export const MAX_CENTS=10000000000;
export const id=()=>crypto.randomUUID();
export function cents(value){
 const s=String(value).trim().replace(',','.');
 if(!/^\d{1,9}(\.\d{1,2})?$/.test(s)) throw Error('Enter a positive euro amount with at most two decimal places.');
 const [a,b='']=s.split('.'); const n=Number(a)*100+Number(b.padEnd(2,'0'));
 if(n>MAX_CENTS) throw Error('Maximum task cost is €100,000,000.'); return n;
}
export function validate(data){
 const fail=()=>{throw Error('Invalid backup or board. Check names, costs and limits (50 phases, 200 groups, 1,000 tasks).');};
 const str=(x,max)=>typeof x==='string' && x.length<=max;
 const ids=new Set(); const ident=x=>{if(!str(x,80)||! /^[A-Za-z0-9_-]{1,80}$/.test(x)||ids.has(x))fail();ids.add(x);};
 if(!data||data.schema!==1||!str(data.title,120)||!data.title.trim()||!Array.isArray(data.phases)||data.phases.length>50)fail();
 let groups=0,tasks=0;
 for(const p of data.phases){ident(p.id);if(!str(p.name,120)||!p.name.trim()||!Array.isArray(p.groups))fail();groups+=p.groups.length;
 for(const g of p.groups){ident(g.id);if(!str(g.name,120)||!g.name.trim()||!['parallel','sequential'].includes(g.mode)||!Array.isArray(g.tasks))fail();tasks+=g.tasks.length;
 for(const t of g.tasks){ident(t.id);if(!str(t.title,200)||!t.title.trim()||!str(t.notes,5000)||!Number.isSafeInteger(t.cost)||t.cost<0||t.cost>MAX_CENTS||typeof t.done!=='boolean')fail();}
 }}
 if(groups>200||tasks>1000||new TextEncoder().encode(JSON.stringify(data)).length>200000)fail();return data;
}
export function normalize(data){for(const p of data.phases)for(const g of p.groups)if(g.mode==='parallel')g.tasks.sort((a,b)=>b.cost-a.cost||a.id.localeCompare(b.id));return data;}
export function totals(data){let total=0,completed=0,count=0,done=0;for(const p of data.phases)for(const g of p.groups)for(const t of g.tasks){total+=t.cost;count++;if(t.done){completed+=t.cost;done++;}}return{total,completed,remaining:total-completed,count,done};}
export const empty=()=>({schema:1,title:'Our renovation',phases:[]});
export function demo(){return {schema:1,title:'A home, one step at a time',phases:[{id:id(),name:'Make it solid',groups:[{id:id(),name:'Before anything else',mode:'sequential',tasks:[{id:id(),title:'Survey & planning',cost:85000,notes:'Check the structure, permits and priorities.',done:true},{id:id(),title:'Roof repairs',cost:720000,notes:'Compare three quotes. Confirm insulation is included.',done:false}]},{id:id(),name:'While the roof is underway',mode:'parallel',tasks:[{id:id(),title:'New windows',cost:640000,notes:'Measure every opening before ordering.',done:false},{id:id(),title:'Electrical plan',cost:125000,notes:'Think about sockets, lighting and future needs.',done:false}]}]},{id:id(),name:'Make it yours',groups:[{id:id(),name:'Finishing touches',mode:'sequential',tasks:[{id:id(),title:'Paint the living room',cost:65000,notes:'Test colours in natural light.',done:false}]}]}]};}
