import { db, enc } from "../_shared/db.ts";

const env = (name: string) => Deno.env.get(name) ?? "";
const corsHeaders = (request: Request) => {
  const origin = request.headers.get("origin") ?? "";
  const allowed = /^https:\/\/(?:staging\.)?bicarakrypto-website\.pages\.dev$/.test(origin)
    || origin === "http://localhost:3000" || origin === "http://127.0.0.1:3000"
    || origin === "https://bicarakrypto.com" || origin === "https://www.bicarakrypto.com";
  return { "access-control-allow-origin": allowed ? origin : "https://bicarakrypto.com", "access-control-allow-headers": "authorization, apikey, content-type, x-client-info", "access-control-allow-methods": "POST, OPTIONS", "access-control-max-age": "86400", vary: "origin" };
};
const json = (request: Request, body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders(request), "content-type": "application/json", "cache-control": "no-store" } });
const encoder = new TextEncoder();
const decode64 = (value: string) => Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
const encode64 = (value: Uint8Array) => btoa(String.fromCharCode(...value));
const hex = (value: Uint8Array) => [...value].map((b) => b.toString(16).padStart(2, "0")).join("");

async function encryptCredentials(apiKey: string, apiSecret: string) {
  const encoded = env("STUDENT_EXCHANGE_CREDENTIALS_KEY") || env("GATE_STUDENT_CREDENTIALS_KEY");
  const rawKey = decode64(encoded);
  if (rawKey.length !== 32) throw new Error("encryption_unavailable");
  const key = await crypto.subtle.importKey("raw", rawKey, "AES-GCM", false, ["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, encoder.encode(JSON.stringify({ apiKey, apiSecret })));
  return { ciphertext: encode64(new Uint8Array(ciphertext)), iv: encode64(iv) };
}

async function authenticate(request: Request) {
  const authorization = request.headers.get("authorization") ?? "";
  if (!authorization.startsWith("Bearer ")) return null;
  const response = await fetch(`${env("SUPABASE_URL")}/auth/v1/user`, { headers: { apikey: env("SUPABASE_ANON_KEY"), authorization }, signal: AbortSignal.timeout(10000) });
  if (!response.ok) return null;
  const user = await response.json().catch(() => null);
  return typeof user?.id === "string" ? user : null;
}

async function signBybit(apiKey: string, apiSecret: string) {
  const timestamp = Date.now().toString();
  const recvWindow = "5000";
  const query = "";
  const key = await crypto.subtle.importKey("raw", encoder.encode(apiSecret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(`${timestamp}${apiKey}${recvWindow}${query}`));
  return { timestamp, recvWindow, signature: hex(new Uint8Array(signature)) };
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(request) });
  if (request.method !== "POST") return json(request, { error: "POST required" }, 405);
  const user = await authenticate(request).catch(() => null);
  if (!user) return json(request, { error: "Sila log masuk semula." }, 401);
  let body: any;
  try { body = await request.json(); } catch { return json(request, { error: "Permintaan tidak sah." }, 400); }
  const action = String(body?.action ?? "status");
  let failureStage = "student_lookup";
  try {
    const students = await db(`students?select=id,has_kita,status&user_id=eq.${enc(user.id)}&limit=1`);
    const student = students?.[0];
    if (!student || !student.has_kita || student.status === "suspended") return json(request, { error: "Akses KITA tidak ditemui untuk akaun ini." }, 403);

    failureStage = "saved_credential_lookup";
    const saved = await db(`bybit_api_credentials?select=student_id,bybit_uid,connected_at,last_verified_at&student_id=eq.${enc(student.id)}&limit=1`);
    if (action === "status") return json(request, { connected: Boolean(saved?.length), connectedAt: saved?.[0]?.connected_at ?? null, bybitUid: saved?.[0]?.bybit_uid ?? null });
    if (action === "disconnect") {
      await db(`bybit_api_credentials?student_id=eq.${enc(student.id)}`, { method: "DELETE" });
      return json(request, { connected: false });
    }
    if (action !== "connect") return json(request, { error: "Tindakan tidak disokong." }, 400);

    const apiKey = String(body?.apiKey ?? "").trim();
    const apiSecret = String(body?.apiSecret ?? "").trim();
    if (!apiKey || !apiSecret || apiKey.length > 256 || apiSecret.length > 256) return json(request, { error: "Masukkan API Key dan API Secret Bybit." }, 400);

    failureStage = "verified_bybit_uid_lookup";
    const linkedRows = await db(`platform_accounts?select=account_ref&student_id=eq.${enc(student.id)}&platform=eq.bybit&status=eq.verified&verified=eq.true&limit=1`);
    const linked = linkedRows?.[0];
    if (!linked) return json(request, { error: "Sahkan UID Bybit anda dahulu di Akaun Saya." }, 409);

    failureStage = "bybit_api_verification";
    const signed = await signBybit(apiKey, apiSecret);
    let response: Response;
    try {
      response = await fetch("https://api.bybit.com/v5/user/query-api", { headers: { "X-BAPI-API-KEY": apiKey, "X-BAPI-TIMESTAMP": signed.timestamp, "X-BAPI-RECV-WINDOW": signed.recvWindow, "X-BAPI-SIGN": signed.signature, "X-BAPI-SIGN-TYPE": "2" }, signal: AbortSignal.timeout(15000) });
    } catch { return json(request, { error: "Bybit tidak dapat dicapai sekarang. Cuba lagi sebentar lagi." }, 502); }
    const data = await response.json().catch(() => null);
    if (!response.ok || !data || data.retCode !== 0) return json(request, { error: "Bybit menolak API Key. Semak key, secret dan akses API baca sahaja." }, 400);
    if (String(data.result?.userID ?? "") !== String(linked.account_ref)) return json(request, { error: "UID dalam API Key ini tidak sepadan dengan UID Bybit yang disahkan untuk akaun portal ini." }, 409);
    if (Number(data.result?.readOnly) !== 1) return json(request, { error: "Key ini tidak dilaporkan sebagai read-only. Buat API Key Bybit baharu dengan kebenaran baca sahaja." }, 400);

    failureStage = "credential_encryption";
    let encrypted: { ciphertext: string; iv: string };
    try { encrypted = await encryptCredentials(apiKey, apiSecret); }
    catch { return json(request, { error: "Penyimpanan selamat belum disediakan. Hubungi pentadbir portal." }, 503); }
    const connectedAt = new Date().toISOString();
    failureStage = "credential_storage";
    await db("bybit_api_credentials?on_conflict=student_id", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=representation" }, body: JSON.stringify([{ student_id: student.id, bybit_uid: String(linked.account_ref), ciphertext: encrypted.ciphertext, iv: encrypted.iv, connected_at: connectedAt, last_verified_at: connectedAt, updated_at: connectedAt }]) });
    return json(request, { connected: true, connectedAt, bybitUid: String(linked.account_ref) });
  } catch {
    console.error("[bybit-key] request failed", { stage: failureStage });
    return json(request, { error: "Permintaan gagal diproses. Cuba lagi sebentar lagi." }, 500);
  }
});
