import { env, json, type Platform } from "../_shared/affiliate.ts";
import { db, enc } from "../_shared/db.ts";

const manual = new Set(["hata","hyperliquid","other"]);
const clean = (x:unknown) => String(x ?? "").trim();
const norm = (x:unknown) => clean(x).toLowerCase();
const extract = (payload:any):{platform:Platform,uid:string}[] => {
  const values:[Platform,string][] = [
    ["hata",clean(payload["UID HATA"])], ["bybit",clean(payload["UID Bybit"])],
    ["gateio",clean(payload["UID Gate"])], ["mexc",clean(payload["UID MEXC"])],
    ["bitget",clean(payload["UID Bitget"])], ["hyperliquid",clean(payload["Alamat wallet Hyperliquid"])],
  ];
  const other=clean(payload["Exchange lain: nama exchange dan UID"]);
  if(other) values.push(["other",other]);
  return values.filter(([,uid])=>uid.length>=3 && uid.length<=64).map(([platform,uid])=>({platform,uid}));
};
Deno.serve(async req => {
  if(req.method!=="POST") return json({error:"POST required"},405);
  if(!env("FORM_WEBHOOK_SECRET") || req.headers.get("x-form-secret")!==env("FORM_WEBHOOK_SECRET")) return json({error:"Unauthorized"},401);
  let payload:any; try { payload=await req.json(); } catch { return json({error:"Invalid JSON"},400); }
  const email=norm(payload["Gmail (sama seperti yang didaftarkan untuk Screener / Portal)"] ?? payload.gmail);
  const name=clean(payload["Nama penuh"] ?? payload.name);
  if(!email || !email.includes("@")) return json({error:"Gmail is required"},400);
  try {
    const students=await db(`students?select=id&email=eq.${enc(email)}&limit=1`);
    const student=students?.[0];
    if(!student){
      await db("uid_submissions_unmatched",{method:"POST",body:JSON.stringify({gmail:email,name:name||null,payload})});
      return json({received:true,matched:false});
    }
    const results=[];
    for(const {platform,uid} of extract(payload)){
      const existing=await db(`platform_accounts?select=id,student_id&platform=eq.${platform}&account_ref=eq.${enc(uid)}&limit=1`);
      if(existing?.[0] && existing[0].student_id!==student.id){
        await db(`platform_accounts?id=eq.${enc(existing[0].id)}`,{method:"PATCH",body:JSON.stringify({note:"UID submitted by another student; admin review required",last_checked_at:new Date().toISOString()})});
        await db("sync_log",{method:"POST",body:JSON.stringify({platform,ok:false,message:"UID conflict found during form intake; admin review required"})});
        results.push({platform,result:"conflict_review"}); continue;
      }
      const status=manual.has(platform)?"manual":"pending";
      const saved=await db(`platform_accounts?on_conflict=student_id%2Cplatform`,{method:"POST",headers:{Prefer:"resolution=merge-duplicates,return=representation"},body:JSON.stringify([{student_id:student.id,platform,account_ref:uid,status,verified:false,verified_at:null,note:null}])});
      const account=saved?.[0];
      if(account && status==="pending"){
        const internal=env("AFFILIATE_INTERNAL_SECRET");
        if(internal){
          await fetch(`${env("SUPABASE_URL")}/functions/v1/affiliate-verify`,{method:"POST",headers:{"content-type":"application/json","x-internal-secret":internal},body:JSON.stringify({account_id:account.id})});
        }
      }
      results.push({platform,result:status});
    }
    return json({received:true,matched:true,accounts:results.length,results});
  } catch(e) { console.error("uid-intake failed",String(e).slice(0,180)); return json({error:"Unable to process submission"},500); }
});
