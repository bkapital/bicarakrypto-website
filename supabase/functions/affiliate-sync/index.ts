import { asNum, env, epochMs, hasApi, json, malaysiaYesterday, request, rows, safeErr, type Platform } from "../_shared/affiliate.ts";
import { db, enc, upsert } from "../_shared/db.ts";

const supported:Platform[]=["bitget","bybit","gateio","mexc"];
const sum=(items:any[],keys:string[])=>{let seen=false,total=0;for(const x of items)for(const k of keys){const n=asNum(x?.[k]);if(n!==null){seen=true;total+=n;break;}}return seen?total:null;};
const accountUid=(x:any)=>String(x.uid??x.user_id??x.member_id??x.customerUid??x.customer_uid??"");
const log=async(platform:string,ok:boolean,message:string)=>{try{await db("sync_log",{method:"POST",body:JSON.stringify({platform,ok,message:message.slice(0,180)})});}catch{}}
const dateRange=(start:string,end:string)=>({from:String(Math.floor(epochMs(start)/1000)),to:String(Math.floor(epochMs(end,true)/1000))});
const utcTodayInMalaysia=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kuala_Lumpur",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const decode64=(value:string)=>Uint8Array.from(atob(value),c=>c.charCodeAt(0));
const hex=(value:Uint8Array)=>[...value].map(b=>b.toString(16).padStart(2,"0")).join("");
async function decryptGateCredentials(ciphertext:string,iv:string){
  const raw=decode64(env("GATE_STUDENT_CREDENTIALS_KEY"));
  if(raw.length!==32)throw new Error("student_key_encryption_unavailable");
  const key=await crypto.subtle.importKey("raw",raw,"AES-GCM",false,["decrypt"]);
  const clear=await crypto.subtle.decrypt({name:"AES-GCM",iv:decode64(iv)},key,decode64(ciphertext));
  return JSON.parse(new TextDecoder().decode(clear)) as {apiKey:string;apiSecret:string};
}
async function gatePrivateGet(apiKey:string,apiSecret:string,path:string,params:Record<string,string>={}){
  const query=new URLSearchParams(Object.entries(params).filter(([,v])=>v!="").sort(([a],[b])=>a.localeCompare(b))).toString();
  const bodyHash=hex(new Uint8Array(await crypto.subtle.digest("SHA-512",new TextEncoder().encode(""))));
  const timestamp=String(Math.floor(Date.now()/1000));
  const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(apiSecret),{name:"HMAC",hash:"SHA-512"},false,["sign"]);
  const signature=hex(new Uint8Array(await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(`GET\n${path}\n${query}\n${bodyHash}\n${timestamp}`))));
  const response=await fetch(`https://api.gateio.ws${path}${query?`?${query}`:""}`,{headers:{KEY:apiKey,Timestamp:timestamp,SIGN:signature},signal:AbortSignal.timeout(15000)});
  const data=await response.json().catch(()=>null);
  if(!response.ok||data?.label)throw new Error(`gate_http_${response.status}_${String(data?.label??"error").slice(0,40)}`);
  return data;
}
const parseGateTime=(x:any)=>asNum(x?.create_time_ms??x?.create_time??x?.timestamp);
const gateSpotPair=(x:any)=>String(x.currency_pair??"").toUpperCase();
async function syncGatePrivateDay(uid:string,day:string,credential:any){
  const range=dateRange(day,day);
  const from=Math.max(Number(range.from),Math.floor(Date.parse(credential.connected_at)/1000));
  const to=Number(range.to);
  if(from>to)return null;
  const access=await decryptGateCredentials(credential.ciphertext,credential.iv);
  const privateData:any={capabilities:{},spotTrades:[],futuresTrades:[],deposits:[],withdrawals:[],spotTransfers:[],futuresTransfers:[]};
  const get=async(name:string,path:string,params:Record<string,string>)=>{
    try{const result=await gatePrivateGet(access.apiKey,access.apiSecret,path,params);privateData.capabilities[name]={ok:true};return result;}
    catch(error){const msg=String(error);privateData.capabilities[name]={ok:false,code:(msg.match(/gate_http_(\d+)_/)?.[1]??(msg.includes("timeout")?"timeout":"unavailable"))};return null;}
  };
  const list=(v:any)=>Array.isArray(v)?v:[];
  // Each endpoint is read-only. The supported range is one Malaysian calendar day.
  const [accountDetail,spotTrades,futuresTrades,deposits,withdrawals,spotBook,futuresBook,spotAccounts,futuresAccount,totalBalance]=await Promise.all([
    get("account","/api/v4/account/detail",{}),
    get("spotTrades","/api/v4/spot/my_trades",{from:String(from),to:String(to),limit:"1000",page:"1"}),
    get("futuresTrades","/api/v4/futures/usdt/my_trades_timerange",{from:String(from),to:String(to),limit:"1000",offset:"0"}),
    get("deposits","/api/v4/wallet/deposits",{from:String(from),to:String(to),limit:"500",offset:"0"}),
    get("withdrawals","/api/v4/wallet/withdrawals",{from:String(from),to:String(to),limit:"500",offset:"0"}),
    get("spotTransfers","/api/v4/spot/account_book",{from:String(from),to:String(to),limit:"1000",page:"1"}),
    get("futuresTransfers","/api/v4/futures/usdt/account_book",{from:String(from),to:String(to),type:"dnw",limit:"1000",offset:"0"}),
    get("spotBalance","/api/v4/spot/accounts",{}),
    get("futuresBalance","/api/v4/futures/usdt/accounts",{}),
    get("totalBalance","/api/v4/wallet/total_balance",{currency:"USDT"}),
  ]);
  privateData.capabilities.account={ok:Boolean(accountDetail)};
  const spot=list(spotTrades).map((x:any)=>({time:parseGateTime(x),pair:gateSpotPair(x),side:String(x.side??""),amount:String(x.amount??""),price:String(x.price??""),quoteAmount:String(x.deal??""),fee:String(x.fee??""),feeAsset:String(x.fee_currency??"")}));
  const futures=list(futuresTrades).map((x:any)=>({time:parseGateTime(x),pair:String(x.contract??""),side:(Number(x.size)>0?"BUY":Number(x.size)<0?"SELL":""),size:String(x.size??""),closeSize:String(x.close_size??""),price:String(x.price??""),value:String(x.trade_value??x.value??""),fee:String(x.fee??x.point_fee??""),role:String(x.role??"")}));
  const depositRows=list(deposits).map((x:any)=>({time:parseGateTime(x),asset:String(x.currency??""),amount:String(x.amount??""),status:String(x.status??"")}));
  const withdrawalRows=list(withdrawals).map((x:any)=>({time:parseGateTime(x),asset:String(x.currency??""),amount:String(x.amount??""),fee:String(x.fee??""),status:String(x.status??"")}));
  // Gate asset record codes 702/701 mean transfer to/from perpetual futures.
  const spotTransferRows=list(spotBook).filter((x:any)=>["701","702"].includes(String(x.code))).map((x:any)=>({time:asNum(x.time??parseGateTime(x)),asset:String(x.currency??""),amount:String(Math.abs(Number(x.change)||0)),direction:String(x.code)==="702"?"in":"out",code:String(x.code),text:String(x.text??"")}));
  // This request is already limited to Gate's dnw account-book records. Gate may put
  // a numeric reference (rather than the word "transfer") in `text`, so classify
  // the returned records by the signed balance change instead of searching text.
  const futuresTransferRows=list(futuresBook).map((x:any)=>({time:asNum(x.time??parseGateTime(x)),asset:"USDT",amount:String(Math.abs(Number(x.change)||0)),direction:Number(x.change)>=0?"in":"out",text:String(x.text??"")}));
  privateData.spotTrades=spot;privateData.futuresTrades=futures;privateData.deposits=depositRows;privateData.withdrawals=withdrawalRows;privateData.spotTransfers=spotTransferRows;privateData.futuresTransfers=futuresTransferRows;
  const totalByAsset=new Map<string,number>();
  for(const x of list(spotAccounts)){const currency=String(x.currency??"").toUpperCase(),amount=asNum(x.available);if(currency&&amount!==null)totalByAsset.set(currency,(totalByAsset.get(currency)??0)+amount+(asNum(x.locked)??0));}
  // Value spot assets only when every non-zero holding has a direct USDT ticker.
  let spotBalance:number|null=Array.isArray(spotAccounts)?0:null;
  const tickers=await fetch("https://api.gateio.ws/api/v4/spot/tickers",{signal:AbortSignal.timeout(15000)}).then(r=>r.ok?r.json():null).catch(()=>null);
  const prices=new Map<string,number>();
  for(const t of list(tickers)){const pair=String(t.currency_pair??"").toUpperCase(),price=asNum(t.last);if(pair.endsWith("_USDT")&&price!==null)prices.set(pair.slice(0,-5),price);}
  for(const [asset,amount] of totalByAsset){if(asset==="USDT"){spotBalance+=amount;continue;}const price=prices.get(asset);if(price===undefined){if(amount>0)spotBalance=null;continue;}if(spotBalance!==null)spotBalance+=amount*price;}
  const fa=futuresAccount&&typeof futuresAccount==="object"?futuresAccount:{};
  // Gate's USDT-converted snapshot covers classic and unified accounts. Prefer it;
  // fall back to direct endpoint values where those are available.
  const details=totalBalance?.details??{};
  const totalSpot=asNum(details.spot?.amount);
  const totalFutures=asNum(details.futures?.amount), totalFuturesPnl=asNum(details.futures?.unrealised_pnl);
  const futuresEquity=totalFutures!==null?(totalFutures+(totalFuturesPnl??0)):
    (asNum(fa.total)!==null&&asNum(fa.unrealised_pnl)!==null)?(asNum(fa.total)!+asNum(fa.unrealised_pnl)!):null;
  privateData.capabilities.spotBalance={ok:privateData.capabilities.totalBalance?.ok===true||privateData.capabilities.spotBalance?.ok===true,complete:(totalSpot??spotBalance)!==null};
  privateData.capabilities.futuresBalance={ok:privateData.capabilities.totalBalance?.ok===true||privateData.capabilities.futuresBalance?.ok===true,complete:futuresEquity!==null};
  privateData.balanceSpotUsdt=totalSpot??spotBalance;
  privateData.balanceFuturesUsdt=futuresEquity;
  privateData.balanceAt=new Date().toISOString();
  // Count only completed cash movements, never pending/blocked requests.
  const depositUsdt=depositRows.reduce((s:number,x:any)=>x.asset.toUpperCase()==="USDT"&&x.status==="DONE"?s+(Number(x.amount)||0):s,0);
  const withdrawalUsdt=withdrawalRows.reduce((s:number,x:any)=>x.asset.toUpperCase()==="USDT"&&x.status==="DONE"?s+(Number(x.amount)||0):s,0);
  // Personal trade totals are only reported when Gate's quote/fee is already USDT.
  const spotVol=spot.reduce((s:number,x:any)=>x.pair.endsWith("_USDT")?s+(Number(x.quoteAmount)||0):s,0);
  const spotFees=spot.some((x:any)=>x.feeAsset.toUpperCase()==="USDT")?spot.reduce((s:number,x:any)=>x.feeAsset.toUpperCase()==="USDT"?s+(Number(x.fee)||0):s,0):null;
  const futuresVol=futures.some((x:any)=>x.value!==""&&Number.isFinite(Number(x.value)))?futures.reduce((s:number,x:any)=>s+(Number(x.value)||0),0):null;
  const futuresFees=futures.reduce((s:number,x:any)=>s+(Number(x.fee)||0),0);
  return {privateData,depositUsdt:depositRows.some(x=>x.asset.toUpperCase()==="USDT"&&x.status==="DONE")?depositUsdt:null,withdrawalUsdt:withdrawalRows.some(x=>x.asset.toUpperCase()==="USDT"&&x.status==="DONE")?withdrawalUsdt:null,spotVol:spot.length?spotVol:null,futuresVol,spotFees,futuresFees:futures.length?futuresFees:null};
}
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
        let effectiveDays=(body.backfill===true||from)&&["gateio","mexc"].includes(platform)?days.filter(d=>Date.now()-epochMs(d)<30*86400000):days;
        // During the 5-minute pilot, refresh both today's activity and yesterday's final totals.
        if(platform==="gateio"&&!(body.backfill===true||from))effectiveDays=[...new Set([yesterday,utcTodayInMalaysia()])];
        const accounts=await db(`platform_accounts?select=platform,account_ref&platform=eq.${platform}&status=eq.verified&limit=10000`);
        const gateCredentials=platform==="gateio"?await db("gate_api_credentials?select=gate_uid,connected_at,ciphertext,iv&limit=10000"):[];
        const credentialsByUid=new Map((gateCredentials||[]).map((x:any)=>[String(x.gate_uid),x]));
        let synced=0,failed=0;
        await mapLimit(accounts||[],platform==="bitget"?5:3,async(a:any)=>{
          for(const day of effectiveDays){try{
            const values:any=await activity(platform,a.account_ref,day);
            if(platform==="gateio"){
              const credential=credentialsByUid.get(String(a.account_ref));
              if(credential){
                const privateResult=await syncGatePrivateDay(String(a.account_ref),day,credential);
                if(privateResult){
                  const existing=await db(`exchange_daily?select=raw,deposit_usdt,withdraw_usdt,balance_usdt,volume_spot,volume_futures,fee_paid&platform=eq.gateio&account_ref=eq.${enc(a.account_ref)}&day=eq.${day}&limit=1`);
                  const old=existing?.[0]||{};
                  const oldRaw=old.raw&&typeof old.raw==="object"?old.raw:{};
                  const oldPrivate=oldRaw.private&&typeof oldRaw.private==="object"?oldRaw.private:{};
                  const fresh=privateResult.privateData;
                  // Keep last successful values if an endpoint is temporarily unavailable or lacks scope.
                  for(const endpoint of ["spotTrades","futuresTrades","deposits","withdrawals","spotTransfers","futuresTransfers"]){if(fresh.capabilities[endpoint]?.ok!==true)fresh[endpoint]=oldPrivate[endpoint]??[];}
                  for(const endpoint of ["spotBalance","futuresBalance"]){if(fresh.capabilities[endpoint]?.complete!==true){if(endpoint==="spotBalance")fresh.balanceSpotUsdt=oldPrivate.balanceSpotUsdt??null;else fresh.balanceFuturesUsdt=oldPrivate.balanceFuturesUsdt??null;}}
                  // The first sync just after Malaysia midnight is the prior day's closing snapshot.
                  // Preserve it on later 5-minute runs so yesterday is not overwritten by today's balance.
                  if(day!==utcTodayInMalaysia()&&oldPrivate.balanceAt){fresh.balanceSpotUsdt=oldPrivate.balanceSpotUsdt??fresh.balanceSpotUsdt;fresh.balanceFuturesUsdt=oldPrivate.balanceFuturesUsdt??fresh.balanceFuturesUsdt;fresh.balanceAt=oldPrivate.balanceAt;}
                  fresh.capabilities={...oldPrivate.capabilities,...fresh.capabilities};
                  const privSpot=privateResult.spotVol??oldPrivate.volumeSpotUsdt??null;
                  const privFutures=privateResult.futuresVol??oldPrivate.volumeFuturesUsdt??null;
                  const privSpotFees=privateResult.spotFees??oldPrivate.feesSpotUsdt??null;
                  const privFuturesFees=privateResult.futuresFees??oldPrivate.feesFuturesUsdt??null;
                  fresh.volumeSpotUsdt=privSpot;fresh.volumeFuturesUsdt=privFutures;
                  fresh.feesSpotUsdt=privSpotFees;fresh.feesFuturesUsdt=privFuturesFees;
                  const privateDeposit=privateResult.depositUsdt??oldPrivate.depositUsdt??null;
                  const privateWithdrawal=privateResult.withdrawalUsdt??oldPrivate.withdrawalUsdt??null;
                  fresh.depositUsdt=privateDeposit;fresh.withdrawalUsdt=privateWithdrawal;
                  values.deposit_usdt=privateDeposit??old.deposit_usdt??values.deposit_usdt;
                  values.withdraw_usdt=privateWithdrawal??old.withdraw_usdt??values.withdraw_usdt;
                  values.volume_spot=privSpot??old.volume_spot??values.volume_spot;
                  values.volume_futures=privFutures??old.volume_futures??values.volume_futures;
                  values.fee_paid=old.fee_paid??values.fee_paid;
                  // Keep balances split by market in raw; don't mislabel spot assets as futures equity.
                  values.balance_usdt=old.balance_usdt??null;
                  values.traded=(fresh.spotTrades.length+fresh.futuresTrades.length)>0?true:(values.traded??null);
                  values.raw={...values.raw,private:fresh,privateSyncedAt:new Date().toISOString()};
                }
              }
            }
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
