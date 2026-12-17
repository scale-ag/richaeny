import test from 'node:test';import assert from 'node:assert/strict';import {metrics,filterRows,classify,mergeRows,daily,csvCell,reportingOptions,reportingMetrics,reportingDaily} from '../src/web/shared/model.js';import {dateInTimeZone} from '../src/web/shared/dates.js';
const row={date:'2026-12-01',ad_id:'123',campaign_id:'456',destination_type:'WHATSAPP',spend_cents:10000,conversations:2,impressions:1000,link_clicks:10,funnel:'whatsapp'};
test('tabelas regionais exibem conversas e custo diário e total',()=>{
 const data=[row,{...row,date:'2026-12-02',spend_cents:5000,conversations:1}];
 const options=reportingOptions(data,{factor:1.1385,result:null});
 assert.equal(options.result,'conversations');
 const total=reportingMetrics(data,options);assert.equal(total.results,3);assert.equal(total.cost,56.925000000000004);
 const points=reportingDaily(data,{since:'2026-12-01',until:'2026-12-02'},{coverage:{since:'2026-12-01',until:'2026-12-02'}},options);
 assert.equal(points[0].metrics.results,2);assert.equal(points[1].metrics.results,1);
});
test('recorte misto mantém resultados e custos de cada funil separados',()=>{
 const data=[row,{...row,funnel:'leads',leads:4,spend_cents:20000},{...row,funnel:'trafego',spend_cents:30000}];
 const total=reportingMetrics(data,reportingOptions(data,{factor:1,result:null}));
 assert.equal(total.spend,600);assert.equal(total.results,null);
 assert.deepEqual(total.breakdown.map(b=>[b.label,b.results,b.cost]),[['conversas',2,50],['leads',4,50]]);
});
test('destino prevalece sobre nome e aba geral preserva históricos',()=>{
 const data=['WHATSAPP','INSTAGRAM_PROFILE','UNKNOWN'].map(destination_type=>classify({...row,destination_type,campaign_name:'[SEGUIDORES][VENDAS]'},{campaigns:{}}));
 const state={since:row.date,until:row.date,view:'geral'};
 assert.deepEqual(data.map(r=>r.funnel),['whatsapp','seguidores','pendente']);
 for(const view of ['whatsapp','seguidores'])assert.equal(filterRows(data,{...state,view}).length,1);
 assert.equal(filterRows(data,state).length,3);
});
test('seguidores não incorpora visitas ao perfil ou campanhas regionais',()=>{
 const data=[{...row,region:'Bahia'},{...row,funnel:'perfil',region:'Telemedicina'}];
 const selected=filterRows(data,{since:'2026-12-01',until:'2026-12-01',view:'seguidores'});
 assert.equal(selected.length,0);
 assert.equal(metrics(selected,{result:'follows',available:false}).results,null);
});
test('custos ponderados, imposto uma vez e CTR independente do imposto',()=>{const m=metrics([row,{...row,spend_cents:20000,conversations:1}],{factor:1.1385,result:'conversations'});assert.equal(m.spend,341.55);assert.equal(m.cost,113.85000000000001);assert.equal(m.ctr,1);assert.equal(metrics([row],{result:'conversations'}).cost,50);});
test('divisor zero e métrica indisponível não são custo zero',()=>{assert.equal(metrics([],{result:'conversations'}).cost,null);assert.equal(metrics([row],{result:'follows',available:false}).results,null);});
test('destino divergente não entra no funil',()=>{const c={campaigns:{456:{funnel:'whatsapp',expected_destination:['WHATSAPP'],region:'Bahia'}}};assert.equal(classify(row,c).funnel,'whatsapp');assert.equal(classify({...row,destination_type:'WEBSITE'},c).funnel,'pendente');});
test('recoleta substitui a janela inteira e não duplica',()=>{assert.equal(mergeRows([row],[{...row,spend_cents:5000}],'2026-12-01','2026-12-01')[0].spend_cents,5000);assert.equal(mergeRows([row],[],'2026-12-01','2026-12-01').length,0);});
test('filtros aplicam data, funil e IDs',()=>{assert.equal(filterRows([row],{since:'2026-12-01',until:'2026-12-01',view:'whatsapp',campaign:'456'}).length,1);assert.equal(filterRows([row],{since:'2026-12-02',until:'2026-12-02',view:'geral'}).length,0);});
test('dias ausentes não viram zero e fuso segue a conta',()=>{const d=daily([],{since:'2026-12-01',until:'2026-12-02'},{coverage:{since:'2026-12-02',until:'2026-12-02'},today:'2026-12-02'},{});assert.equal(d[0].covered,false);assert.equal(d[1].covered,true);assert.equal(dateInTimeZone(new Date('2026-12-07T04:00:00Z'),'America/Los_Angeles'),'2026-12-06');});
test('exportação impede fórmula em nome vindo da Meta',()=>{assert.equal(csvCell('=1+1'),'"\'=1+1"');assert.equal(csvCell('A "B"'),'"A ""B"""');});

import {followCount} from '../src/node/follows.js';
test('seguidores atribuídos, sem substituir por visitas',()=>{
 assert.equal(followCount([{value:'3'}]),3);
 assert.equal(followCount('7'),7);
 assert.equal(followCount(undefined),0);
 assert.throws(()=>followCount({visits:12}));
 const r=metrics([{...row,follows:4}],{result:'follows'});
 assert.equal(r.cost,25);
});
