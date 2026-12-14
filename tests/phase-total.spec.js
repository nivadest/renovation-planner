import {test,expect} from '@playwright/test';
import {randomBytes,createHash} from 'node:crypto';

const fixture=()=>({schema:1,title:'Synthetic phase regression',phases:[
 {id:'phase-a',name:'Structure',groups:[
  {id:'group-a',name:'Ordered work',mode:'sequential',tasks:[
   {id:'task-a',title:'Survey',cost:1001,notes:'Already completed',done:true},
   {id:'task-b',title:'Roof',cost:2002,notes:'Synthetic only',done:false}]},
  {id:'group-b',name:'Parallel work',mode:'parallel',tasks:[
   {id:'task-c',title:'Windows',cost:3003,notes:'Synthetic only',done:false}]}]},
 {id:'phase-b',name:'Finishing',groups:[{id:'group-c',name:'Finishes',mode:'sequential',tasks:[]}]},
 {id:'phase-empty',name:'Later',groups:[]}
]});

// Intercept EVERY API operation before navigation. Never access a real board,
// including when testing the public production JavaScript after deployment.
async function setup(page,baseURL,{draft=false}={}){
 const token=randomBytes(32).toString('base64url');
 const state={data:fixture(),version:7,reads:0,writes:[],unexpected:[]};
 const origin=new URL(baseURL).origin;
 await page.route('**/*',async route=>{
  const request=route.request(),url=new URL(request.url());
  if(url.pathname==='/board'){
   if(request.method()==='GET'){state.reads++;return route.fulfill({json:{data:state.data,version:state.version}});}
   if(request.method()==='PUT'){
    const data=request.postDataJSON();state.writes.push(structuredClone(data));state.data=data;state.version++;
    return route.fulfill({json:{data:state.data,version:state.version}});
   }
   state.unexpected.push(request.method());return route.abort();
  }
  if(url.origin===origin&&['GET','HEAD'].includes(request.method()))return route.continue();
  state.unexpected.push(url.origin+url.pathname);return route.abort();
 });
 if(draft){const key='renovation-draft-'+createHash('sha256').update(token).digest('hex');await page.addInitScript(({key,value})=>sessionStorage.setItem(key,value),{key,value:JSON.stringify({data:state.data,version:state.version,pending:true})});}
 await page.goto(new URL('?phase-totals=20261214#edit='+token,baseURL).href);
 await expect(page.getByTestId('phase-total')).toHaveText(['€60.06','€0.00','€0.00']);
 return state;
}
const saved=async page=>{await expect(page.locator('dialog')).toHaveCount(0);await expect(page.getByRole('status')).toContainText('Synced');};

test('phase totals render mobile without writing or changing existing board data',async({page,baseURL})=>{
 await page.setViewportSize({width:390,height:844});
 const state=await setup(page,baseURL),before=structuredClone(state.data);
 await expect(page.getByTestId('total')).toHaveText('€60.06');
 await expect(page.getByTestId('completed')).toHaveText('€10.01');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.evaluate(()=>window.dispatchEvent(new Event('online')));
 await expect.poll(()=>state.reads).toBeGreaterThan(1);
 await page.reload();await saved(page);
 const waitDownload=page.waitForEvent('download');await page.getByRole('button',{name:'Export backup',exact:true}).click();
 const stream=await(await waitDownload).createReadStream();const chunks=[];for await(const chunk of stream)chunks.push(chunk);
 expect(JSON.parse(Buffer.concat(chunks).toString())).toEqual(before);
 expect(state.data).toEqual(before);expect(state.writes).toEqual([]);expect(state.unexpected).toEqual([]);
 await page.screenshot({path:'test-results/phase-totals-mobile.png',fullPage:true});
});

test('phase totals refresh after edits, completion, moves, deletion, import and remote sync',async({page,baseURL})=>{
 const state=await setup(page,baseURL);
 await page.getByRole('button',{name:'Edit task Survey',exact:true}).click();
 await page.getByLabel('Cost in EUR').fill('15.01');await page.getByRole('button',{name:'Save',exact:true}).click();await saved(page);
 await expect(page.getByTestId('phase-total').first()).toHaveText('€65.06');
 await page.getByRole('checkbox',{name:'Complete Survey',exact:true}).uncheck();await saved(page);
 await expect(page.getByTestId('phase-total').first()).toHaveText('€65.06');
 await page.getByRole('button',{name:'Move task Survey',exact:true}).click();await page.getByLabel('Destination group').selectOption('group-c');await page.getByRole('button',{name:'Move task',exact:true}).click();await saved(page);
 await expect(page.getByTestId('phase-total')).toHaveText(['€50.05','€15.01','€0.00']);
 page.on('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Delete task Roof',exact:true}).click();await saved(page);
 await expect(page.getByTestId('phase-total')).toHaveText(['€30.03','€15.01','€0.00']);
 await page.getByRole('button',{name:'Import backup',exact:true}).click();await page.getByLabel('Backup JSON file').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fixture()))});await page.getByRole('button',{name:'Replace board',exact:true}).click();await saved(page);
 await expect(page.getByTestId('phase-total')).toHaveText(['€60.06','€0.00','€0.00']);
 expect(state.writes).toHaveLength(5);
 const remote=fixture();remote.phases[0].groups[0].tasks[0].cost=10000;state.data=remote;state.version++;
 await page.evaluate(()=>window.dispatchEvent(new Event('online')));
 await expect(page.getByTestId('phase-total').first()).toHaveText('€150.05');
 await expect(page.getByTestId('total')).toHaveText('€150.05');
 expect(state.writes).toHaveLength(5);expect(state.unexpected).toEqual([]);
 for(const body of state.writes){expect(body.schema).toBe(1);for(const phase of body.phases)expect(Object.keys(phase).sort()).toEqual(['groups','id','name']);}
});

test('existing unsynced draft is preserved without saving on narrow mobile',async({page,baseURL})=>{
 await page.setViewportSize({width:320,height:844});
 const state=await setup(page,baseURL,{draft:true});
 await expect(page.getByRole('status')).toContainText('Unsynced draft restored');
 expect(state.reads).toBe(0);expect(state.writes).toEqual([]);
 const stored=await page.evaluate(()=>Object.values(sessionStorage).map(x=>JSON.parse(x)));
 expect(stored).toEqual([{data:fixture(),version:7,pending:true}]);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 expect(state.unexpected).toEqual([]);
});
