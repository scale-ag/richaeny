import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readAddress,shortHash,crossLink} from '../src/web/shared/address.js';
const base={view:'geral',preset:'this_month',since:'2026-12-01',until:'2026-12-13',tax:true,chart:'auto',campaign:'',keywordMode:'period'};
test('links principais sem filtros vazios',()=>{
 assert.equal(shortHash(base),'');
 assert.equal(shortHash({...base,view:'whatsapp'}),'#whatsapp');
 assert.equal(crossLink(base,'seguidores'),'./#seguidores');
 assert.equal(crossLink(base,'google'),'./google.html');
 assert.equal(crossLink(base,'geral'),'./');
});
test('aceita formato longo anterior e mantém filtros de links compactos',()=>{
 const prior=readAddress('#view=whatsapp&preset=custom&since=2026-12-07&until=2026-12-12&tax=false');
 assert.equal(prior.get('view'),'whatsapp');
 const state={...Object.fromEntries(prior),tax:false,campaign:'123456789012345678',keyword:'a & b + ç?'};
 const q=readAddress(shortHash(state));
 for(const [key,value] of Object.entries(state))assert.equal(q.get(key),String(value));
 assert.equal(crossLink(state,'google'),'./google.html#p=datas&de=2026-12-07&ate=2026-12-12&t=0');
 assert.equal(shortHash({...base,preset:'rolling_7'}),'#p=7d');
});
