import readline from 'node:readline';
import { stdin, stdout } from 'node:process';
import { createHmac } from 'node:crypto';

function hidden(question) {
  return new Promise(resolve => {
    stdout.write(question);
    let value = '';
    const wasRaw = stdin.isRaw;
    stdin.setRawMode?.(true); stdin.resume();
    const onData = b => {
      const s = b.toString();
      if (s === '\r' || s === '\n') { stdin.off('data', onData); stdin.setRawMode?.(wasRaw || false); stdout.write('\n'); resolve(value); }
      else if (s === '\u0003') process.exit(130);
      else if (s === '\u007f') value = value.slice(0, -1);
      else value += s;
    };
    stdin.on('data', onData);
  });
}
const platform = (await hidden('Exchange (bybit, bitget, gateio, mexc): ')).toLowerCase();
if (!['bybit','bitget','gateio','mexc'].includes(platform)) { console.error('Unsupported exchange.'); process.exit(2); }
const uid = await hidden('Referred account UID (hidden): ');
const now = Date.now().toString();
let url, headers = { 'content-type':'application/json' }, method = 'GET', body;
if (platform === 'bybit') {
  const key=process.env.BYBIT_AFF_KEY, secret=process.env.BYBIT_AFF_SECRET;
  if(!key||!secret) throw new Error('Set BYBIT_AFF_KEY and BYBIT_AFF_SECRET in this terminal first.');
  const q=new URLSearchParams({uid}).toString(), win='5000';
  headers={'content-type':'application/json','X-BAPI-API-KEY':key,'X-BAPI-TIMESTAMP':now,'X-BAPI-RECV-WINDOW':win,'X-BAPI-SIGN':createHmac('sha256',secret).update(now+key+win+q).digest('hex')};
  url=`https://api.bybit.com/v5/user/aff-customer-info?${q}`;
} else if(platform==='gateio') {
  const key=process.env.GATE_PARTNER_KEY, secret=process.env.GATE_PARTNER_SECRET;
  if(!key||!secret) throw new Error('Set GATE_PARTNER_KEY and GATE_PARTNER_SECRET in this terminal first.');
  const path='/api/v4/rebate/partner/sub_list', q=new URLSearchParams({user_id:uid}).toString(), timestamp=Math.floor(Date.now()/1000).toString();
  // Gate signs the SHA-512 hash of the (empty) request body, then the canonical request.
  const bodyHash = (await import('node:crypto')).createHash('sha512').update('').digest('hex');
  const sig=createHmac('sha512',secret).update(`GET\n${path}\n${q}\n${bodyHash}\n${timestamp}`).digest('hex');
  headers={'KEY':key,'Timestamp':timestamp,'SIGN':sig}; url=`https://api.gateio.ws${path}?${q}`;
} else if(platform==='bitget') {
  const key=process.env.BITGET_AFF_KEY, secret=process.env.BITGET_AFF_SECRET, pass=process.env.BITGET_AFF_PASSPHRASE;
  if(!key||!secret||!pass) throw new Error('Set BITGET_AFF_KEY, BITGET_AFF_SECRET and BITGET_AFF_PASSPHRASE in this terminal first.');
  method='POST'; body=JSON.stringify({uid}); const path='/api/v2/broker/customer-list';
  headers={'content-type':'application/json','ACCESS-KEY':key,'ACCESS-PASSPHRASE':pass,'ACCESS-TIMESTAMP':now,'ACCESS-SIGN':createHmac('sha256',secret).update(now+method+path+body).digest('base64')}; url=`https://api.bitget.com${path}`;
} else {
  const key=process.env.MEXC_AFF_KEY, secret=process.env.MEXC_AFF_SECRET;
  if(!key||!secret) throw new Error('Set MEXC_AFF_KEY and MEXC_AFF_SECRET in this terminal first.');
  const q=new URLSearchParams({uid,timestamp:now}), sig=createHmac('sha256',secret).update(q.toString()).digest('hex');
  headers={'X-MEXC-APIKEY':key}; url=`https://api.mexc.com/api/v3/rebate/affiliate/referral?${q}&signature=${sig}`;
}
try {
  const r=await fetch(url,{method,headers,body,signal:AbortSignal.timeout(15000)});
  const data=await r.json().catch(()=>({}));
  const list=Array.isArray(data?.list)?data.list:Array.isArray(data?.data)?data.data:Array.isArray(data?.data?.list)?data.data.list:Array.isArray(data?.result?.list)?data.result.list:[];
  const found=list.length>0 || Boolean(data?.data?.uid||data?.result?.uid||data?.uid);
  const message=String(data?.message??'').replace(/\b\d{5,}\b/g,'[redacted]').slice(0,180);
  const joined=list[0]?.user_join_time??data?.data?.registerTime??data?.data?.register_time??null;
  const joinedNumber=Number(joined);
  const joinedIso=Number.isFinite(joinedNumber)&&joinedNumber>1000000000?new Date(joinedNumber<100000000000?joinedNumber*1000:joinedNumber).toISOString():joined;
  console.log(JSON.stringify({exchange:platform,httpStatus:r.status,apiSuccess:r.ok,apiError:r.ok?undefined:{label:data?.label??data?.code??null,message:message||undefined},referralMatch:found?'record returned':'no record returned',recordCount:list.length,registeredAt:joinedIso},null,2));
} catch { console.error('Request failed. Check network and key permissions; no UID or credentials were printed.'); process.exitCode=1; }
