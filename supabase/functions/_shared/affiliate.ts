export type Platform = "bybit" | "bitget" | "gateio" | "mexc" | "hata" | "hyperliquid" | "other";
export const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
export const env = (name: string) => Deno.env.get(name) ?? "";
export const isoDay = (date: Date) => date.toISOString().slice(0, 10);
export const malaysiaYesterday = () => { const d = new Date(Date.now() + 8 * 3600000); d.setUTCHours(0,0,0,0); d.setUTCDate(d.getUTCDate()-1); return isoDay(d); };
export const epochMs = (day: string, end = false) => Date.parse(`${day}T${end ? "23:59:59.999" : "00:00:00.000"}+08:00`);
export const asNum = (v: unknown): number | null => { const n = typeof v === "number" ? v : Number(v); return Number.isFinite(n) ? n : null; };
export const rows = (v: any): any[] => Array.isArray(v) ? v : Array.isArray(v?.data) ? v.data : Array.isArray(v?.data?.list) ? v.data.list : Array.isArray(v?.list) ? v.list : [];
export const safeErr = (e: unknown) => String(e instanceof Error ? e.message : e).replace(/\b\d{5,}\b/g, "[redacted]").slice(0, 240);

async function hmac(alg: string, secret: string, data: string, output: "hex" | "base64" = "hex") {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: alg }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data)));
  return output === "base64" ? btoa(String.fromCharCode(...sig)) : [...sig].map(x => x.toString(16).padStart(2,"0")).join("");
}
async function fetchRetry(url:string, init:RequestInit) {
  for(let attempt=0;attempt<4;attempt++) {
    try {
      const response=await fetch(url,{...init,signal:AbortSignal.timeout(15000)});
      if(response.status!==429 && response.status<500) return response;
      if(attempt===3) return response;
      const retryAfter=Number(response.headers.get("retry-after"));
      await new Promise(resolve=>setTimeout(resolve,Number.isFinite(retryAfter)&&retryAfter>0?Math.min(retryAfter*1000,8000):500*(2**attempt)));
    } catch(e) { if(attempt===3) throw e; await new Promise(resolve=>setTimeout(resolve,500*(2**attempt))); }
  }
  throw new Error("Exchange request retry limit reached");
}
export async function request(platform: Platform, path: string, method = "GET", body?: unknown, params?: Record<string,string>) {
  const q = new URLSearchParams(params ?? {}).toString();
  const query = q ? `?${q}` : "";
  const bodyText = body === undefined ? "" : JSON.stringify(body);
  const now = Date.now().toString();
  let base = "", headers: Record<string,string> = { "content-type":"application/json" };
  if (platform === "bybit") {
    base = "https://api.bybit.com";
    const key = env("BYBIT_AFF_KEY"), secret = env("BYBIT_AFF_SECRET");
    headers["X-BAPI-API-KEY"] = key; headers["X-BAPI-TIMESTAMP"] = now; headers["X-BAPI-RECV-WINDOW"] = "5000";
    headers["X-BAPI-SIGN"] = await hmac("SHA-256", secret, now + key + "5000" + (method === "GET" ? q : bodyText));
  } else if (platform === "bitget") {
    base = "https://api.bitget.com";
    const key = env("BITGET_AFF_KEY"), secret = env("BITGET_AFF_SECRET");
    headers["ACCESS-KEY"] = key; headers["ACCESS-PASSPHRASE"] = env("BITGET_AFF_PASSPHRASE"); headers["ACCESS-TIMESTAMP"] = now;
    headers["ACCESS-SIGN"] = await hmac("SHA-256", secret, now + method + path + query + bodyText, "base64");
  } else if (platform === "gateio") {
    base = "https://api.gateio.ws";
    const key = env("GATE_PARTNER_KEY"), secret = env("GATE_PARTNER_SECRET");
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const hash = [...new Uint8Array(await crypto.subtle.digest("SHA-512", new TextEncoder().encode(bodyText)))].map(x=>x.toString(16).padStart(2,"0")).join("");
    const sig = await hmac("SHA-512", secret, `${method}\n${path}\n${q}\n${hash}\n${timestamp}`);
    headers.KEY = key; headers.Timestamp = timestamp; headers.SIGN = sig;
  } else if (platform === "mexc") {
    base = "https://api.mexc.com";
    const key = env("MEXC_AFF_KEY"), secret = env("MEXC_AFF_SECRET");
    const signedParams = new URLSearchParams({ ...(params ?? {}), timestamp: now });
    const signature = await hmac("SHA-256", secret, signedParams.toString());
    headers["X-MEXC-APIKEY"] = key;
    const full = `${base}${path}?${signedParams.toString()}&signature=${signature}`;
    const response = await fetchRetry(full, { method, headers, body: method === "GET" ? undefined : bodyText });
    const data = await response.json().catch(()=>({}));
    if (!response.ok) throw new Error(`${platform} HTTP ${response.status}`);
    return data;
  } else throw new Error(`${platform} is manual verification only`);
  const response = await fetchRetry(base + path + query, { method, headers, body: method === "GET" ? undefined : bodyText });
  const data = await response.json().catch(()=>({}));
  if (!response.ok) throw new Error(`${platform} HTTP ${response.status}`);
  if (platform === "bybit" && data.retCode && data.retCode !== 0) throw new Error(`bybit API error ${data.retCode}`);
  if (platform === "gateio" && data.label) throw new Error(`gate API error ${data.label}`);
  if (platform === "bitget" && data.code && data.code !== "00000") throw new Error(`bitget API error ${data.code}`);
  return data;
}

export function apiConfig(platform: Platform) {
  if(platform === "bybit") return { key:"BYBIT_AFF_KEY", secret:"BYBIT_AFF_SECRET" };
  if(platform === "bitget") return { key:"BITGET_AFF_KEY", secret:"BITGET_AFF_SECRET" };
  if(platform === "gateio") return { key:"GATE_PARTNER_KEY", secret:"GATE_PARTNER_SECRET" };
  if(platform === "mexc") return { key:"MEXC_AFF_KEY", secret:"MEXC_AFF_SECRET" };
  return { key:"", secret:"" };
}
export function hasApi(platform: Platform) { const c=apiConfig(platform); return !!c.key && !!c.secret && !!env(c.key) && !!env(c.secret) && (platform !== "bitget" || !!env("BITGET_AFF_PASSPHRASE")); }

export async function verifyUid(platform: Platform, uid: string) {
  if(platform === "bybit") return request(platform,"/v5/user/aff-customer-info","GET",undefined,{uid});
  if(platform === "bitget") return request(platform,"/api/v2/broker/customer-list","POST",{uid});
  if(platform === "gateio") return request(platform,"/api/v4/rebate/partner/sub_list","GET",undefined,{user_id:uid});
  if(platform === "mexc") return request(platform,"/api/v3/rebate/affiliate/referral","GET",undefined,{uid});
  throw new Error(`${platform} requires manual verification`);
}
export function findRecord(data: any, uid: string): any | null {
  const list = rows(data);
  if(list.length) {
    const hasUid = list.some(x => x.uid !== undefined || x.user_id !== undefined || x.member_id !== undefined || x.id !== undefined);
    return list.find(x => String(x.uid ?? x.user_id ?? x.member_id ?? x.id ?? "") === uid) ?? (hasUid ? null : list[0]);
  }
  const item = data?.result ?? data?.data ?? data;
  if(item && typeof item === "object" && (item.uid || item.user_id || item.registerTime || item.register_time || item.registered_at)) return item;
  return null;
}
