import { env } from "./affiliate.ts";
const base = () => `${env("SUPABASE_URL")}/rest/v1/`;
const headers = () => ({ apikey: env("SUPABASE_SERVICE_ROLE_KEY"), authorization: `Bearer ${env("SUPABASE_SERVICE_ROLE_KEY")}`, "content-type":"application/json", Prefer:"return=representation" });
export async function db(path:string, init:RequestInit={}) {
  const r=await fetch(base()+path,{...init,headers:{...headers(),...(init.headers as Record<string,string>||{})},signal:AbortSignal.timeout(20000)});
  if(!r.ok) throw new Error(`database HTTP ${r.status}`);
  if(r.status===204) return null;
  return await r.json();
}
export const enc=(v:string)=>encodeURIComponent(v);
export const upsert=async(table:string,values:unknown[],onConflict:string)=>db(`${table}?on_conflict=${encodeURIComponent(onConflict)}`,{method:"POST",headers:{Prefer:"resolution=merge-duplicates,return=representation"},body:JSON.stringify(values)});
