import fs from 'node:fs';
import {createMetaClient} from '../src/node/meta-client.js';
import {createGoogleClient} from '../src/node/google-client.js';
import {dateInTimeZone,eachDay,startOfMonth} from '../src/web/shared/dates.js';
import {followCount} from '../src/node/follows.js';
const cfg=k=>JSON.parse(fs.readFileSync('config/'+k+'.json'));
const c=cfg('dashboard'),g=cfg('google'),until=dateInTimeZone(new Date(),c.timezone),since=startOfMonth(until);
const client=createMetaClient({token:process.env.META_ACCESS_TOKEN,apiVersion:c.api_version,allowedAccountIds:[c.account_id]});
const auth=JSON.parse(process.env.GOOGLE_ADS_OAUTH);
const res=await fetch('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({client_id:auth.client_id,client_secret:auth.client_secret,refresh_token:auth.refresh_token,grant_type:'refresh_token'})});
if(!res.ok)throw Error(res.status);
const query=createGoogleClient({accessToken:(await res.json()).access_token,customerId:g.customer_id,version:g.api_version});
const [ma,ga]=await Promise.all([client.getAll('act_'+c.account_id+'/insights',{level:'account',time_increment:1,time_range:{since,until},fields:'spend,impressions,inline_link_clicks,instagram_profile_follow,actions',...c.attribution}),query(`SELECT segments.date,metrics.cost_micros,metrics.impressions,metrics.clicks,metrics.conversions FROM customer WHERE segments.date BETWEEN '${since}' AND '${until}'`)]);
for(const k of ['snapshot','google']){
const meta=k==='snapshot',file=k+'.json';
const live=process.argv[2]==="--public"?await(await fetch("https://scale-ag.github.io/richaeny/"+'data/'+file+'?v='+Date.now())).json():JSON.parse(fs.readFileSync('.work/'+file));
const data=(live.rows||live.campaigns).filter(r=>r.date>=since&&r.date<=until);
console.log(k,live.generated_at,live.source||live.api_version,'campaigns',new Set(data.map(r=>r.campaign_id)).size);
const cols=meta?['spend_cents','impressions','link_clicks','conversations','follows','leads']:['cost_micros','impressions','clicks','conversions'];
const sums=a=>cols.map(key=>a.reduce((s,r)=>s+Number(r[key]||0),0));
const base=meta?ma.map(r=>({date:r.date_start,spend_cents:Math.round(r.spend*100),impressions:r.impressions,link_clicks:r.inline_link_clicks,conversations:r.actions?.find(a=>a.action_type==='onsite_conversion.messaging_conversation_started_7d')?.value,follows:followCount(r.instagram_profile_follow),leads:r.actions?.find(a=>a.action_type==='lead')?.value})):ga.map(r=>({date:r.segments.date,cost_micros:r.metrics.costMicros,...r.metrics}));
console.log(cols,'source',sums(base),'dash',sums(data));
for(const date of eachDay(since,until)){
const a=sums(base.filter(r=>r.date===date)),b=sums(data.filter(r=>r.date===date));
if(date!==until&&a.some((n,i)=>Math.abs(n-b[i])>0.00001))process.exitCode=1;console.log(date,a.join(' '),a.some((n,i)=>Math.abs(n-b[i])>0.00001)?'DIVERGENT '+b:'ok');
}
}
