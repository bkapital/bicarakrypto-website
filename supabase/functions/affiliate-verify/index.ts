import { apiConfig, env, findRecord, json, safeErr, verifyUid, type Platform } from "../_shared/affiliate.ts";
import { db, enc } from "../_shared/db.ts";

const allowed=new Set<Platform>(["bybit","bitget","gateio","mexc"]);
const registeredAt=(record:any)=>{
  const value=record.user_join_time??record.registerTime??record.register_time??record.registered_at;
  if(value===undefined||value===null||value==="")return null;
  const n=Number(value);
  if(Number.isFinite(n)&&n>1000000000)return new Date(n<100000000000? n*1000:n).toISOString();
  return String(value);
};
Deno.serve(async req=>{
  if(req.method!=="POST") return json({error:"POST required"},405);
  const internal=env("AFFILIATE_INTERNAL_SECRET"), cron=env("AFFILIATE_CRON_SECRET");
  if(!((internal && req.headers.get("x-internal-secret")===internal)||(cron && req.headers.get("x-cron-secret")===cron))) return json({error:"Unauthorized"},401);
  const body=await req.json().catch(()=>({}));
  try{
    let accounts:any[];
    if(body.account_id){ accounts=await db(`platform_accounts?select=id,platform,account_ref,status,last_checked_at&id=eq.${enc(String(body.account_id))}&limit=1`); }
    else { accounts=await db("platform_accounts?select=id,platform,account_ref,status,last_checked_at,created_at&status=in.(pending,not_referral)&order=created_at.asc&limit=300"); }
    const output=[];
    for(const a of accounts||[]){
      const platform=a.platform as Platform;
      if(!allowed.has(platform)) continue;
      if(a.status==="not_referral" && (Date.now()-Date.parse(a.created_at)>14*86400000 || (a.last_checked_at && Date.now()-Date.parse(a.last_checked_at)<86400000))) continue;
      const config=apiConfig(platform);
      if(!env(config.key)||!env(config.secret)||(platform==="bitget"&&!env("BITGET_AFF_PASSPHRASE"))) continue;
      try{
        const data=await verifyUid(platform,a.account_ref), record=findRecord(data,a.account_ref);
        const patch=record?{status:"verified",verified:true,verified_at:new Date().toISOString(),registered_at:registeredAt(record),kyc:record.kycStatus||record.kyc_status||record.kyc||null,last_checked_at:new Date().toISOString(),note:null}:{status:"not_referral",verified:false,verified_at:null,last_checked_at:new Date().toISOString()};
        await db(`platform_accounts?id=eq.${enc(a.id)}`,{method:"PATCH",body:JSON.stringify(patch)});
        output.push({id:a.id,status:patch.status});
      }catch(e){
        const msg=safeErr(e);
        const invalid=/invalid (uid|user id)|uid (format|not found)|illegal uid/i.test(msg);
        await db(`platform_accounts?id=eq.${enc(a.id)}`,{method:"PATCH",body:JSON.stringify({status:invalid?"invalid":a.status,last_checked_at:new Date().toISOString(),note:invalid?"Exchange rejected UID format":"Verification temporarily unavailable"})});
        output.push({id:a.id,status:invalid?"invalid":"error"});
      }
    }
    return json({checked:output.length,results:output});
  }catch(e){console.error("affiliate-verify failed",safeErr(e));return json({error:"Verification job failed"},500);}
});
