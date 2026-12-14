import { db, enc, upsert } from "../_shared/db.ts";

const env = (name: string) => Deno.env.get(name) ?? "";
const encoder = new TextEncoder();
const decode64 = (value: string) => Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
const corsHeaders = (request: Request) => {
  const origin = request.headers.get("origin") ?? "";
  const allowed = /^https:\/\/(?:staging\.)?bicarakrypto-website\.pages\.dev$/.test(origin)
    || origin === "http://localhost:3000" || origin === "http://127.0.0.1:3000"
    || origin === "https://bicarakrypto.com" || origin === "https://www.bicarakrypto.com";
  return { "access-control-allow-origin": allowed ? origin : "https://bicarakrypto.com", "access-control-allow-headers": "authorization, apikey, content-type, x-client-info", "access-control-allow-methods": "POST, OPTIONS", "access-control-max-age": "86400", vary: "origin" };
};
const json = (request: Request, body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders(request), "content-type": "application/json", "cache-control": "no-store" } });
const hex = (value: Uint8Array) => [...value].map((b) => b.toString(16).padStart(2, "0")).join("");
const malaysiaDay = (timestamp: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kuala_Lumpur", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(timestamp));

async function authenticate(request: Request) {
  const authorization = request.headers.get("authorization") ?? "";
  if (!authorization.startsWith("Bearer ")) return null;
  const response = await fetch(`${env("SUPABASE_URL")}/auth/v1/user`, { headers: { apikey: env("SUPABASE_ANON_KEY"), authorization }, signal: AbortSignal.timeout(10000) });
  if (!response.ok) return null;
  const user = await response.json().catch(() => null);
  return typeof user?.id === "string" ? user : null;
}

async function signedGet(path: string, params: Record<string, string>, apiKey: string, apiSecret: string) {
  const query = new URLSearchParams(Object.entries(params).sort(([a], [b]) => a.localeCompare(b))).toString();
  const timestamp = Date.now().toString();
  const recvWindow = "10000";
  const key = await crypto.subtle.importKey("raw", encoder.encode(apiSecret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = hex(new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(`${timestamp}${apiKey}${recvWindow}${query}`))));
  const response = await fetch(`https://api.bybit.com${path}?${query}`, { headers: { "X-BAPI-API-KEY": apiKey, "X-BAPI-TIMESTAMP": timestamp, "X-BAPI-RECV-WINDOW": recvWindow, "X-BAPI-SIGN": signature, "X-BAPI-SIGN-TYPE": "2" }, signal: AbortSignal.timeout(20000) });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data || data.retCode !== 0) throw new Error(`Bybit API ${path} failed (${data?.retCode ?? response.status})`);
  return data.result ?? {};
}

async function paged(path: string, params: Record<string, string>, apiKey: string, apiSecret: string) {
  const result: any[] = [];
  let cursor = "";
  for (let page = 0; page < 50; page++) {
    const data = await signedGet(path, { ...params, ...(cursor ? { cursor } : {}) }, apiKey, apiSecret);
    result.push(...(data.list ?? data.rows ?? []));
    if (!data.nextPageCursor) break;
    cursor = String(data.nextPageCursor);
  }
  return result;
}

async function pagedByTime(path: string, params: Record<string, string>, start: number, end: number, maxDays: number, apiKey: string, apiSecret: string) {
  const result: any[] = [];
  const maxWindow = maxDays * 24 * 60 * 60 * 1000 - 1000;
  for (let from = start; from <= end;) {
    const to = Math.min(from + maxWindow, end);
    result.push(...await paged(path, { ...params, startTime: String(from), endTime: String(to) }, apiKey, apiSecret));
    from = to + 1000;
  }
  return result;
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(request) });
  if (request.method !== "POST") return json(request, { error: "POST required" }, 405);
  const user = await authenticate(request).catch(() => null);
  if (!user) return json(request, { error: "Sila log masuk semula." }, 401);
  let failureStage = "student_lookup";
  try {
    const students = await db(`students?select=id,has_kita,status&user_id=eq.${enc(user.id)}&limit=1`);
    const student = students?.[0];
    if (!student || !student.has_kita || student.status === "suspended") return json(request, { error: "Akses KITA tidak ditemui untuk akaun ini." }, 403);
    failureStage = "credential_lookup";
    const saved = (await db(`bybit_api_credentials?select=bybit_uid,ciphertext,iv&student_id=eq.${enc(student.id)}&limit=1`))?.[0];
    if (!saved) return json(request, { error: "Sambungkan API read-only Bybit di Akaun Saya dahulu." }, 409);
    const encodedKey = env("STUDENT_EXCHANGE_CREDENTIALS_KEY") || env("GATE_STUDENT_CREDENTIALS_KEY");
    const rawKey = decode64(encodedKey);
    if (rawKey.length !== 32) return json(request, { error: "Penyimpanan kunci Bybit belum disediakan." }, 503);
    const cryptoKey = await crypto.subtle.importKey("raw", rawKey, "AES-GCM", false, ["decrypt"]);
    const clear = await crypto.subtle.decrypt({ name: "AES-GCM", iv: decode64(saved.iv) }, cryptoKey, decode64(saved.ciphertext));
    const credentials = JSON.parse(new TextDecoder().decode(clear));
    const { apiKey, apiSecret } = credentials;
    const end = Date.now();
    const start = end - 90 * 24 * 60 * 60 * 1000;

    failureStage = "wallet_balance";
    const wallet = await signedGet("/v5/account/wallet-balance", { accountType: "UNIFIED", coin: "USDT" }, apiKey, apiSecret);
    const coin = wallet.list?.flatMap((x: any) => x.coin ?? []).find((x: any) => x.coin === "USDT");
    const balance = Number(coin?.walletBalance ?? coin?.equity ?? 0);
    const transactions: any[] = [];
    const addTransaction = (time: unknown, source: string, amount: unknown, asset: unknown, pair = "", fee: unknown = null, feeAsset: unknown = "") => {
      const timestamp = Number(time);
      const day = malaysiaDay(timestamp);
      const entry = { transaction_time: Number.isFinite(timestamp) ? Math.floor(timestamp / 1000) : null, currency_pair: pair, source, amount: amount == null ? null : String(amount), amount_asset: String(asset || "USDT"), fee: fee == null ? null : String(fee), fee_asset: String(feeAsset || "") };
      transactions.push({ day, entry });
    };
    failureStage = "transaction_log";
    const [deposits, internalDeposits, withdrawals, transfers, executions] = await Promise.all([
      pagedByTime("/v5/asset/deposit/query-record", { limit: "50" }, start, end, 30, apiKey, apiSecret),
      pagedByTime("/v5/asset/deposit/query-internal-record", { limit: "50" }, start, end, 30, apiKey, apiSecret),
      pagedByTime("/v5/asset/withdraw/query-record", { limit: "50", withdrawType: "2" }, start, end, 30, apiKey, apiSecret),
      pagedByTime("/v5/asset/transfer/query-inter-transfer-list", { limit: "50" }, start, end, 7, apiKey, apiSecret),
      Promise.all(["spot", "linear"].map((category) => pagedByTime("/v5/execution/list", { category, limit: "100" }, start, end, 7, apiKey, apiSecret))).then((pages) => pages.flat()),
    ]);
    for (const item of deposits) addTransaction(item.successAt || item.createTime, "deposit", item.amount, item.coin);
    for (const item of internalDeposits) addTransaction(item.createdTime, "deposit", item.amount, item.coin);
    for (const item of withdrawals) addTransaction(item.updateTime || item.createTime, "withdraw", `-${item.amount}`, item.coin, "", item.withdrawFee, item.coin);
    for (const item of transfers) addTransaction(item.timestamp || item.createTime, "transfer", item.amount, item.coin);

    const byDay = new Map<string, any>();
    const ensure = (day: string) => {
      if (!byDay.has(day)) byDay.set(day, { day, balance_usdt: balance, deposit_usdt: 0, withdraw_usdt: 0, volume_spot: 0, volume_futures: 0, fee_paid: 0, traded: false, transactions: [] });
      return byDay.get(day);
    };
    for (const { day, entry } of transactions) {
      const row = ensure(day);
      row.transactions.push(entry);
      const amount = Number(entry.amount || 0);
      if (entry.source === "deposit") row.deposit_usdt += amount;
      if (entry.source === "withdraw") row.withdraw_usdt += Math.abs(amount);
    }
    for (const item of executions) {
      const day = malaysiaDay(Number(item.execTime));
      const row = ensure(day);
      const category = item.category || (item.isLeverage ? "linear" : "spot");
      const value = Number(item.execValue || Number(item.execQty || 0) * Number(item.execPrice || 0));
      if (category === "spot") row.volume_spot += value; else row.volume_futures += value;
      row.fee_paid += Number(item.execFee || 0);
      row.traded = true;
      row.transactions.push({ transaction_time: Math.floor(Number(item.execTime) / 1000), currency_pair: item.symbol || "", source: "trade", market: category === "spot" ? "spot" : "futures", amount: String(item.execQty ?? ""), amount_asset: item.side || "", price: String(item.execPrice ?? ""), value: String(item.execValue ?? ""), fee: String(item.execFee ?? ""), fee_asset: item.feeCurrency || "" });
    }
    const today = malaysiaDay(end);
    ensure(today);
    const dailyRows = [...byDay.values()].sort((a, b) => a.day.localeCompare(b.day)).map((row) => ({
      day: row.day, balance_usdt: row.balance_usdt, deposit_usdt: row.deposit_usdt, withdraw_usdt: row.withdraw_usdt,
      volume_spot: row.volume_spot, volume_futures: row.volume_futures, fee_paid: row.fee_paid, traded: row.traded,
      updated_at: new Date(end).toISOString(),
      raw: { rowCount: row.transactions.length, transactions: row.transactions, private: { balanceSpotUsdt: balance, balanceFuturesUsdt: balance, balanceAt: new Date(end).toISOString(), source: "bybit-sync" } },
    }));
    await upsert("exchange_daily", dailyRows.map((row) => ({ ...row, platform: "bybit", account_ref: saved.bybit_uid, balance_at: row.updated_at })), "platform,account_ref,day");
    return json(request, { dailyRows, syncedAt: new Date(end).toISOString(), bybitUid: saved.bybit_uid });
  } catch (error) {
    console.error("[bybit-sync] request failed", { stage: failureStage, error: error instanceof Error ? error.message : "unknown" });
    return json(request, { error: failureStage === "wallet_balance" ? "Baki Bybit tidak dapat dimuatkan. Semak kebenaran API read-only." : "Data Bybit tidak dapat dimuatkan. Semak kebenaran API read-only dan cuba lagi." }, 502);
  }
});
