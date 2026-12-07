import { asNum, env, epochMs, hasApi, json, malaysiaYesterday, request, rows, safeErr, type Platform } from "../_shared/affiliate.ts";
import { db, enc, upsert } from "../_shared/db.ts";

const supported:Platform[]=["bitget","bybit","gateio","mexc"];
const sum=(items:any[],keys:string[])=>{let seen=false,total=0;for(const x of items)for(const k of keys){const n=asNum(x?.[k]);if(n!==null){seen=true;total+=n;break;}}return seen?total:null;};
const accountUid=(x:any)=>String(x.uid??x.user_id??x.member_id??x.customerUid??x.customer_uid??"");
const log=async(platform:string,ok:boolean,message:string)=>{try{await db("sync_log",{method:"POST",body:JSON.stringify({platform,ok,message:message.slice(0,180)})});}catch{}}
const dateRange=(start:string,end:string)=>({from:String(Math.floor(epochMs(start)/1000)),to:String(Math.floor(epochMs(end,true)/1000))});
async function mapLimit<T>(items:T[],concurrency:number,fn:(x:T)=>Promise<void>){let next=0;await Promise.all(Array.from({length:Math.min(concurrency,items.length)},async()=>{while(next<items.length){const i=next++;await fn(items[i]);}}));}
async function activity(platform:Platform,uid:string,day:string){
  const range=dateRange(day,day);
  if(platform==="bitget"){
    const deposits=await request(platform,"/api/v2/broker/customer-deposit","POST",{uid,startTime:range.from,endTime:range.to});
    const commissions=await request(platform,"/api/v2/broker/customer-commissions","GET",undefined,{uid,startTime:range.from,endTime:range.to});
    const dep=rows(deposits), com=rows(commissions), volume=sum(com,["dealAmount","volume"]);
    return {deposit_usdt:sum(dep,["amount","depositAmount","amountUsdt","usdtAmount"]),withdraw_usdt:null,volume_spot:sum(com.filter(x=>/spot/i.test(String(x.productType??x.product_type??""))),["dealAmount","volume"]),volume_futures:sum(com.filter(x=>!/spot/i.test(String(x.productType??x.product_type??""))),["dealAmount","volume"]),fee_paid:sum(com,["feePaid","fee_paid"]),traded:volume!==null?volume>0:null,raw:{depositCount:dep.length,commissionCount:com.length}};
  }
  if(platform==="bybit"){
    const data=await request(platform,"/v5/user/aff-customer-info","GET",undefined,{uid,startDate:day,endDate:day});
    const list=rows(data), item=list[0]??data?.result??data?.data??{};
    const spot=asNum(item.spotTradingVolume??item.spot_volume??item.spotVolume), deriv=asNum(item.derivativesTradingVolume??item.derivatives_volume??item.derivativesVolume);
    return {deposit_usdt:null,withdraw_usdt:null,volume_spot:spot,volume_futures:deriv,fee_paid:asNum(item.fee??item.feePaid),traded:spot!==null||deriv!==null?(spot??0)+(deriv??0)>0:null,raw:{depositTotals:item.deposit??item.depositAmount??null}};
  }
  if(platform==="gateio"){
    const list:any[]=[];
    for(let page=1;page<=100;page++){
      const data=await request(platform,"/api/v4/rebate/partner/transaction_history","GET",undefined,{user_id:uid,from:range.from,to:range.to,limit:"1000",offset:String((page-1)*1000)});
      const pageRows=rows(data); list.push(...pageRows); if(pageRows.length<1000)break;
    }
    const pick=(x:any)=>String(x.source??x.market??"").toLowerCase();
    const spot=list.filter(x=>pick(x).includes("spot")), fut=list.filter(x=>/futures|contract|perp/i.test(pick(x)));
    const volumeKeys=["amount","volume","deal_amount","trade_amount"], feeKeys=["fee","fee_paid","commission"];
    const transactions=list.slice(0,1000).map(x=>({
      transaction_time:asNum(x.transaction_time),
      currency_pair:String(x.currency_pair??"").slice(0,40),
      source:String(x.source??"").slice(0,20),
      amount:x.amount==null?null:String(x.amount).slice(0,80),
      amount_asset:String(x.amount_asset??"").slice(0,20),
      fee:x.fee==null?null:String(x.fee).slice(0,80),
      fee_asset:String(x.fee_asset??"").slice(0,20),
    }));
    return {deposit_usdt:null,withdraw_usdt:null,volume_spot:sum(spot,volumeKeys),volume_futures:sum(fut,volumeKeys),fee_paid:sum(list,feeKeys),traded:list.length?((sum(list,volumeKeys)??0)>0):null,raw:{rowCount:list.length,transactions,detailsTruncated:list.length>transactions.length}};
  }
  const data=await request(platform,"/api/v3/rebate/affiliate/referral","GET",undefined,{uid,startTime:range.from,endTime:range.to});
  const list=rows(data), item=list[0]??data?.data??{};
  const spot=asNum(item.spotVolume??item.spot_volume), fut=asNum(item.futuresVolume??item.futures_volume);
  return {deposit_usdt:asNum(item.deposit??item.depositAmount),withdraw_usdt:asNum(item.withdraw??item.withdrawAmount),volume_spot:spot,volume_futures:fut,fee_paid:asNum(item.fee??item.feePaid),traded:spot!==null||fut!==null?(spot??0)+(fut??0)>0:null,raw:{rowCount:list.length}};
}
async function snapshotBitget(day:string){
  const data=await request("bitget","/api/v2/broker/customer-asset","POST",{pageNo:1,pageSize:500});
  const list=rows(data);
  const verified=await db("platform_accounts?select=account_ref&platform=eq.bitget&status=eq.verified&limit=10000");
  const wanted=new Set((verified||[]).map((x:any)=>String(x.account_ref)));
  let matched=0;
  for(const x of list){const uid=accountUid(x);if(!uid||!wanted.has(uid))continue; const balance=asNum(x.balanceUsdt??x.balance_usdt??x.totalAsset??x.asset); if(balance===null)continue;
    await upsert("exchange_daily",[{platform:"bitget",account_ref:uid,day,balance_usdt:balance,balance_at:new Date().toISOString(),raw:{source:"customer-asset",currency:x.currency??x.coin??"unspecified"}}],"platform,account_ref,day");matched++;}
  // Current response page metadata, if present, is respected up to documented cap.
  const totalPages=Math.min(100,Number(data?.data?.totalPage??data?.data?.totalPages??1)||1);
  for(let page=2;page<=totalPages;page++){
    const next=await request("bitget","/api/v2/broker/customer-asset","POST",{pageNo:page,pageSize:500});
    for(const x of rows(next)){const uid=accountUid(x);if(!uid||!wanted.has(uid))continue;const balance=asNum(x.balanceUsdt??x.balance_usdt??x.totalAsset??x.asset);if(balance===null)continue;await upsert("exchange_daily",[{platform:"bitget",account_ref:uid,day,balance_usdt:balance,balance_at:new Date().toISOString(),raw:{source:"customer-asset",currency:x.currency??x.coin??"unspecified"}}],"platform,account_ref,day");matched++;}
  }
  return {matched,currency: list[0]?.currency??list[0]?.coin??"field not present"};
}
Deno.serve(async req=>{
  if(req.method!=="POST")return json({error:"POST required"},405);
  if(!env("AFFILIATE_CRON_SECRET")||req.headers.get("x-cron-secret")!==env("AFFILIATE_CRON_SECRET"))return json({error:"Unauthorized"},401);
  const url=new URL(req.url), mode=url.searchParams.get("mode")??"activity", body=await req.json().catch(()=>({}));
  const requestedPlatform=url.searchParams.get("platform") as Platform|null;
  if(requestedPlatform&&!supported.includes(requestedPlatform))return json({error:"Unsupported platform"},400);
  const from=String(body.from??""), to=String(body.to??from), yesterday=malaysiaYesterday();
  if((body.backfill===true||from)&&(!/^\d{4}-\d{2}-\d{2}$/.test(from)||!/^\d{4}-\d{2}-\d{2}$/.test(to)||from>to))return json({error:"Use valid from/to dates in YYYY-MM-DD"},400);
  try{
    const days:string[]=[];const first=from||yesterday,last=to||yesterday;
    for(let d=new Date(`${first}T00:00:00Z`),end=new Date(`${last}T00:00:00Z`);d<=end;d.setUTCDate(d.getUTCDate()+1))days.push(d.toISOString().slice(0,10));
    if(days.length>90)return json({error:"Backfill is limited to 90 days per request"},400);
    const platforms=mode==="balance"?["bitget" as Platform]:(requestedPlatform?[requestedPlatform]:supported);
    const result:any[]=[];
    for(const platform of platforms){
      if(!hasApi(platform)){await log(platform,true,"skipped: no key");result.push({platform,status:"skipped: no key"});continue;}
      try{
        if(mode==="balance"&&platform==="bitget"){
          const r=await snapshotBitget(days[0]);
          await log(platform,true,`balance snapshot complete; ${r.matched} accounts; response currency ${r.currency}`);
          result.push({platform,ok:true,accounts:r.matched,currency:r.currency});continue;
        }
        if(mode==="balance")continue;
        const effectiveDays=(body.backfill===true||from)&&["gateio","mexc"].includes(platform)?days.filter(d=>Date.now()-epochMs(d)<30*86400000):days;
        const accounts=await db(`platform_accounts?select=platform,account_ref&platform=eq.${platform}&status=eq.verified&limit=10000`);
        let synced=0,failed=0;
        await mapLimit(accounts||[],platform==="bitget"?5:3,async(a:any)=>{
          for(const day of effectiveDays){try{
            const values=await activity(platform,a.account_ref,day);
            await upsert("exchange_daily",[{platform,account_ref:a.account_ref,day,...values}],"platform,account_ref,day"); synced++;
          }catch(e){failed++; await log(platform,false,`activity row failed for day ${day}: ${safeErr(e)}`);}
          }
        });
        await log(platform,failed===0,`activity sync completed: ${synced} rows; ${failed} failed`);
        result.push({platform,ok:failed===0,synced,failed,days:effectiveDays.length,olderDaysSkipped:days.length-effectiveDays.length});
      }catch(e){await log(platform,false,safeErr(e));result.push({platform,ok:false,error:safeErr(e)});}
    }
    return json({mode,days:days.length,result});
  }catch(e){console.error("affiliate-sync failed",safeErr(e));return json({error:"Sync job failed"},500);}
});
