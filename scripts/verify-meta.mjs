import {readFile} from 'node:fs/promises';
import {createMetaClient} from '../src/node/meta-client.js';
import {addDays,dateInTimeZone} from '../src/web/shared/dates.js';
import {followCount} from '../src/node/follows.js';
const read=async file=>JSON.parse(await readFile(file,'utf8'));
const config=await read('config/dashboard.json');
const snapshot=await read('.work/snapshot.json');
if(snapshot.source!=='meta-marketing-api'||snapshot.account_id!==config.account_id||snapshot.kind!=='production')throw Error('A base não é a coleta da conta configurada');
const api=createMetaClient({token:process.env.META_ACCESS_TOKEN,apiVersion:config.api_version,allowedAccountIds:[config.account_id]});
const since=config.data_start;
const until=[snapshot.coverage.until,addDays(dateInTimeZone(new Date(),config.timezone),-1)].sort()[0];
const rows=await api.getAll('act_'+config.account_id+'/insights',{
 level:'account',time_increment:'monthly',time_range:{since,until},...config.attribution,
 fields:'spend,impressions,inline_link_clicks,instagram_profile_follow,actions'
});
const actual=new Map();
for(const row of snapshot.rows){
 if(row.date<since||row.date>until)continue;
 const month=row.date.slice(0,7);
 const totals=actual.get(month)||[0,0,0,0,0];
 const fields=['spend_cents','impressions','link_clicks','follows','conversations'];
 actual.set(month,fields.map((key,i)=>totals[i]+row[key]));
}
for(const row of rows){
 const month=row.date_start.slice(0,7);
 const expected=[Math.round(Number(row.spend)*100),Number(row.impressions||0),Number(row.inline_link_clicks||0),followCount(row.instagram_profile_follow),Number(row.actions?.find(x=>x.action_type==='onsite_conversion.messaging_conversation_started_7d')?.value||0)];
 const delta=expected.map((v,i)=>v-(actual.get(month)?.[i]||0));
 console.log(month,delta);
 if(delta.some(x=>x!==0))process.exitCode=1;
 actual.delete(month);
}
if(actual.size||!rows.length)throw Error('Cobertura mensal divergente');
