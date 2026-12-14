import { db, enc } from "../_shared/db.ts";

const corsHeaders = (request: Request) => {
  const origin = request.headers.get("origin") ?? "";
  const allowed = /^https:\/\/(?:staging\.)?bicarakrypto-website\.pages\.dev$/.test(origin)
    || origin === "http://localhost:3000"
    || origin === "http://127.0.0.1:3000"
    || origin === "https://bicarakrypto.com"
    || origin === "https://www.bicarakrypto.com";
  return {
    "access-control-allow-origin": allowed ? origin : "https://bicarakrypto.com",
    "access-control-allow-headers": "authorization, apikey, content-type, x-client-info",
    "access-control-allow-methods": "POST, OPTIONS",
    "access-control-max-age": "86400",
    "vary": "origin",
  };
};
const json = (request: Request, body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders(request), "content-type": "application/json", "cache-control": "no-store" },
});
const env = (name: string) => Deno.env.get(name) ?? "";
const encoder = new TextEncoder();
const decode64 = (value: string) => Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
const encode64 = (value: Uint8Array) => btoa(String.fromCharCode(...value));
const hex = (value: Uint8Array) => [...value].map((b) => b.toString(16).padStart(2, "0")).join("");

async function gateSignature(secret: string, method: string, path: string, query = "", body = "") {
  const bodyHash = hex(new Uint8Array(await crypto.subtle.digest("SHA-512", encoder.encode(body))));
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-512" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(`${method}\n${path}\n${query}\n${bodyHash}\n${timestamp}`));
  return { timestamp, signature: hex(new Uint8Array(signature)) };
}

async function encryptCredentials(apiKey: string, apiSecret: string) {
  const rawKey = decode64(env("GATE_STUDENT_CREDENTIALS_KEY"));
  if (rawKey.length !== 32) throw new Error("encryption_unavailable");
  const key = await crypto.subtle.importKey("raw", rawKey, "AES-GCM", false, ["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const clear = encoder.encode(JSON.stringify({ apiKey, apiSecret }));
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, clear);
  return { ciphertext: encode64(new Uint8Array(ciphertext)), iv: encode64(iv) };
}

async function authenticate(request: Request) {
  const authorization = request.headers.get("authorization") ?? "";
  if (!authorization.startsWith("Bearer ")) return null;
  const response = await fetch(`${env("SUPABASE_URL")}/auth/v1/user`, {
    headers: { apikey: env("SUPABASE_ANON_KEY"), authorization },
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) return null;
  const user = await response.json().catch(() => null);
  return typeof user?.id === "string" ? user : null;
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
    if (!student || !student.has_kita || student.status === "suspended") {
      return json(request, { error: "Akses KITA tidak ditemui untuk akaun ini." }, 403);
    }

    failureStage = "saved_credential_lookup";
    const saved = await db(`gate_api_credentials?select=student_id,gate_uid,connected_at,renew_by,last_verified_at&student_id=eq.${enc(student.id)}&limit=1`);
    if (action === "status") {
      return json(request, { connected: Boolean(saved?.length), connectedAt: saved?.[0]?.connected_at ?? null, renewBy: saved?.[0]?.renew_by ?? null, gateUid: saved?.[0]?.gate_uid ?? null });
    }
    if (action === "disconnect") {
      await db(`gate_api_credentials?student_id=eq.${enc(student.id)}`, { method: "DELETE" });
      return json(request, { connected: false });
    }
    if (action !== "connect") return json(request, { error: "Tindakan tidak disokong." }, 400);

    const apiKey = String(body?.apiKey ?? "").trim();
    const apiSecret = String(body?.apiSecret ?? "").trim();
    if (!apiKey || !apiSecret || apiKey.length > 256 || apiSecret.length > 256) {
      return json(request, { error: "Masukkan API Key dan API Secret Gate." }, 400);
    }

    failureStage = "verified_gate_uid_lookup";
    const linkedAccounts = await db(`platform_accounts?select=account_ref,status,verified&student_id=eq.${enc(student.id)}&platform=eq.gateio&status=eq.verified&verified=eq.true&limit=1`);
    const linked = linkedAccounts?.[0];
    if (!linked) return json(request, { error: "Sahkan UID Gate anda dahulu di Akaun Saya." }, 409);

    const path = "/api/v4/account/detail";
    failureStage = "gate_api_verification";
    const signed = await gateSignature(apiSecret, "GET", path);
    let gateResponse: Response;
    try {
      gateResponse = await fetch(`https://api.gateio.ws${path}`, {
        headers: { KEY: apiKey, Timestamp: signed.timestamp, SIGN: signed.signature },
        signal: AbortSignal.timeout(15000),
      });
    } catch {
      return json(request, { error: "Gate tidak dapat dicapai sekarang. Cuba lagi sebentar lagi." }, 502);
    }
    failureStage = "gate_response_parse";
    const gateData = await gateResponse.json().catch(() => null);
    if (!gateResponse.ok || !gateData || gateData.label) {
      return json(request, { error: "Gate menolak API Key. Semak APIv4, secret, dan permission Account read-only." }, 400);
    }
    if (String(gateData.user_id ?? "") !== String(linked.account_ref)) {
      return json(request, { error: "UID dalam API Key ini tidak sepadan dengan UID Gate yang telah disahkan untuk akaun portal ini." }, 409);
    }

    failureStage = "credential_encryption";
    let encrypted: { ciphertext: string; iv: string };
    try { encrypted = await encryptCredentials(apiKey, apiSecret); }
    catch { return json(request, { error: "Penyimpanan selamat belum disediakan. Hubungi pentadbir portal." }, 503); }

    const connectedAt = new Date();
    const renewBy = new Date(connectedAt.getTime() + 90 * 24 * 60 * 60 * 1000);
    failureStage = "credential_storage";
    await db("gate_api_credentials?on_conflict=student_id", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=representation" },
      body: JSON.stringify([{
        student_id: student.id,
        gate_uid: String(linked.account_ref),
        ciphertext: encrypted.ciphertext,
        iv: encrypted.iv,
        connected_at: connectedAt.toISOString(),
        renew_by: renewBy.toISOString(),
        last_verified_at: connectedAt.toISOString(),
        updated_at: connectedAt.toISOString(),
      }]),
    });
    return json(request, { connected: true, connectedAt: connectedAt.toISOString(), renewBy: renewBy.toISOString(), gateUid: String(linked.account_ref) });
  } catch {
    // Log only the processing stage. Never log submitted credentials or API responses.
    console.error("[gate-key] request failed", { stage: failureStage });
    return json(request, { error: "Permintaan gagal diproses. Cuba lagi sebentar lagi." }, 500);
  }
});
