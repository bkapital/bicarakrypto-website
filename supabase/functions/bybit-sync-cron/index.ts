import { db, enc, upsert } from "../_shared/db.ts";

const env = (name: string) => Deno.env.get(name) ?? "";
const encoder = new TextEncoder();
const decode64 = (value: string) => Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
const hex = (value: Uint8Array) => [...value].map((b) => b.toString(16).padStart(2, "0")).join("");
const malaysiaDay = (timestamp: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kuala_Lumpur", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(timestamp));

async function signedGet(path: string, params: Record<string, string>, apiKey: string, apiSecret: string) {
  const query = new URLSearchParams(Object.entries(params).sort(([a], [b]) => a.localeCompare(b))).toString();
  const timestamp = Date.now().toString();
  const recvWindow = "10000";
  const key = await crypto.subtle.importKey("raw", encoder.encode(apiSecret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = hex(new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(`${timestamp}${apiKey}${recvWindow}${query}`))));
  const response = await fetch(`https://api.bybit.com${path}?${query}`, { headers: { "X-BAPI-API-KEY": apiKey, "X-BAPI-TIMESTAMP": timestamp, "X-BAPI-RECV-WINDOW": recvWindow, "X-BAPI-SIGN": signature, "X-BAPI-SIGN-TYPE": "2" }, signal: AbortSignal.timeout(15000) });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data || data.retCode !== 0) throw new Error(`Bybit API ${path} failed (${data?.retCode ?? response.status})`);
  return data.result ?? {};
}

async function paged(path: string, params: Record<string, string>, apiKey: string, apiSecret: string) {
  const result: any[] = [];
  let cursor = "";
  for (let page = 0; page < 20; page++) {
    const data = await signedGet(path, { ...params, ...(cursor ? { cursor } : {}) }, apiKey, apiSecret);
    result.push(...(data.list ?? data.rows ?? []));
    if (!data.nextPageCursor) break;
    cursor = String(data.nextPageCursor);
  }
  return result;
}

async function syncAccount(saved: any, rawKey: Uint8Array, day: string, end: number) {
  const cryptoKey = await crypto.subtle.importKey("raw", rawKey, "AES-GCM", false, ["decrypt"]);
  const clear = await crypto.subtle.decrypt({ name: "AES-GCM", iv: decode64(saved.iv) }, cryptoKey, decode64(saved.ciphertext));
  const { apiKey, apiSecret } = JSON.parse(new TextDecoder().decode(clear));
  const oldRow = (await db(`exchange_daily?select=updated_at,raw&platform=eq.bybit&account_ref=eq.${enc(saved.bybit_uid)}&day=eq.${day}&limit=1`))?.[0];
  const parts = day.split("-").map(Number);
  const dayStart = Date.UTC(parts[0], parts[1] - 1, parts[2]) - 8 * 60 * 60 * 1000;
  const start = oldRow?.updated_at ? Math.max(dayStart, Date.parse(oldRow.updated_at) - 2 * 60 * 1000) : Math.max(dayStart, end - 10 * 60 * 1000);
  const walletPromise = signedGet("/v5/account/wallet-balance", { accountType: "UNIFIED", coin: "USDT" }, apiKey, apiSecret);
  const params = { limit: "100", startTime: String(start), endTime: String(end) };
  const [wallet, deposits, internalDeposits, withdrawals, transfers, executions] = await Promise.all([
    walletPromise,
    paged("/v5/asset/deposit/query-record", { ...params, limit: "50" }, apiKey, apiSecret),
    paged("/v5/asset/deposit/query-internal-record", { ...params, limit: "50" }, apiKey, apiSecret),
    paged("/v5/asset/withdraw/query-record", { ...params, limit: "50", withdrawType: "2" }, apiKey, apiSecret),
    paged("/v5/asset/transfer/query-inter-transfer-list", { ...params, limit: "50" }, apiKey, apiSecret),
    Promise.all(["spot", "linear"].map((category) => paged("/v5/execution/list", { ...params, category }, apiKey, apiSecret))).then((pages) => pages.flat()),
  ]);
  const coin = wallet.list?.flatMap((x: any) => x.coin ?? []).find((x: any) => x.coin === "USDT");
  const balance = Number(coin?.walletBalance ?? coin?.equity ?? 0);
  const fresh: any[] = [];
  const add = (item: any, time: unknown, source: string, amount: unknown, asset: unknown, fee: unknown = null) => {
    const timestamp = Number(time);
    fresh.push({ id: String(item.id ?? item.txID ?? item.execId ?? `${source}:${timestamp}:${amount}:${asset}`), transaction_time: Number.isFinite(timestamp) ? Math.floor(timestamp / 1000) : null, currency_pair: String(item.symbol ?? ""), source, amount: amount == null ? null : String(amount), amount_asset: String(asset || "USDT"), fee: fee == null ? null : String(fee), fee_asset: String(item.feeCurrency ?? item.coin ?? "") });
  };
  for (const x of deposits) add(x, x.successAt || x.createTime, "deposit", x.amount, x.coin);
  for (const x of internalDeposits) add(x, x.createdTime, "deposit", x.amount, x.coin);
  for (const x of withdrawals) add(x, x.updateTime || x.createTime, "withdraw", `-${x.amount}`, x.coin, x.withdrawFee);
  for (const x of transfers) add(x, x.timestamp || x.createTime, "transfer", x.amount, x.coin);
  for (const x of executions) {
    const category = x.category || (x.isLeverage ? "linear" : "spot");
    fresh.push({ id: String(x.execId), transaction_time: Math.floor(Number(x.execTime) / 1000), currency_pair: x.symbol || "", source: "trade", market: category === "spot" ? "spot" : "futures", amount: String(x.execQty ?? ""), amount_asset: x.side || "", price: String(x.execPrice ?? ""), value: String(x.execValue ?? ""), fee: String(x.execFee ?? ""), fee_asset: x.feeCurrency || "" });
  }
  const prior = Array.isArray(oldRow?.raw?.transactions) ? oldRow.raw.transactions : [];
  const merged = new Map<string, any>();
  for (const item of [...prior, ...fresh]) merged.set(item.id || `${item.source}:${item.transaction_time}:${item.currency_pair}:${item.amount}:${item.market || ""}:${item.price || ""}`, item);
  const transactions = [...merged.values()].filter((item) => !item.transaction_time || malaysiaDay(Number(item.transaction_time) * 1000) === day);
  let deposit = 0, withdrawal = 0, spot = 0, futures = 0, fee = 0, traded = false;
  for (const item of transactions) {
    if (item.source === "deposit") deposit += Number(item.amount || 0);
    if (item.source === "withdraw") withdrawal += Math.abs(Number(item.amount || 0));
    if (item.source === "trade") { traded = true; if (item.market === "spot") spot += Number(item.value || Number(item.amount || 0) * Number(item.price || 0)); else futures += Number(item.value || Number(item.amount || 0) * Number(item.price || 0)); fee += Number(item.fee || 0); }
  }
  const syncedAt = new Date(end).toISOString();
  await upsert("exchange_daily", [{
    platform: "bybit", account_ref: saved.bybit_uid, day, balance_usdt: balance, balance_at: syncedAt,
    deposit_usdt: deposit, withdraw_usdt: withdrawal, volume_spot: spot, volume_futures: futures, fee_paid: fee, traded,
    updated_at: syncedAt, raw: { rowCount: transactions.length, transactions, private: { balanceSpotUsdt: balance, balanceFuturesUsdt: balance, balanceAt: syncedAt, source: "bybit-sync-cron" } },
  }], "platform,account_ref,day");
}

Deno.serve(async (request) => {
  if (request.method !== "POST") return Response.json({ error: "POST required" }, { status: 405 });
  if (!env("AFFILIATE_CRON_SECRET") || request.headers.get("x-cron-secret") !== env("AFFILIATE_CRON_SECRET")) return Response.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const encodedKey = env("STUDENT_EXCHANGE_CREDENTIALS_KEY") || env("GATE_STUDENT_CREDENTIALS_KEY");
    const rawKey = decode64(encodedKey);
    if (rawKey.length !== 32) throw new Error("Student credential key is not configured");
    const accounts = await db("bybit_api_credentials?select=student_id,bybit_uid,ciphertext,iv&limit=10000");
    const now = Date.now();
    const day = malaysiaDay(now);
    let next = 0, ok = 0, failed = 0;
    const errors: string[] = [];
    const workers = Array.from({ length: Math.min(3, accounts.length) }, async () => {
      while (next < accounts.length) {
        const account = accounts[next++];
        try { await syncAccount(account, rawKey, day, now); ok++; }
        catch (error) { failed++; errors.push(`${account.bybit_uid}: ${error instanceof Error ? error.message : "sync failed"}`); }
      }
    });
    await Promise.all(workers);
    try { await db("sync_log", { method: "POST", body: JSON.stringify({ platform: "bybit", ok: failed === 0, message: `daily sync ${day}: ${ok} accounts ok, ${failed} failed${errors.length ? `; ${errors.slice(0, 2).join("; ")}` : ""}`.slice(0, 180) }) }); } catch { /* sync remains successful if logging fails */ }
    return Response.json({ day, accounts: accounts.length, ok, failed });
  } catch (error) {
    console.error("[bybit-sync-cron] failed", error);
    return Response.json({ error: "Bybit scheduled sync failed" }, { status: 500 });
  }
});
