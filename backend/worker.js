import {validate, normalize} from '../src/model.js';
const MAX=200000;
export default {async fetch(request,env){
 const origin=request.headers.get('Origin');
 const headers={'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Vary':'Origin'};
 if(origin===env.ALLOWED_ORIGIN){headers['Access-Control-Allow-Origin']=origin;headers['Access-Control-Allow-Headers']='Authorization, Content-Type, If-Match';headers['Access-Control-Allow-Methods']='GET, POST, PUT, OPTIONS';}
 const reply=(status,obj)=>new Response(JSON.stringify(obj),{status,headers});
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
 const url=new URL(request.url);
 if(url.pathname==='/health')return reply(200,{ok:true});
 if(url.pathname!=='/board')return reply(404,{error:'Not found'});
 // CORS is not authorization. Every board operation needs a 256-bit capability.
 const match=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(request.headers.get('Authorization')||'');
 if(!match)return reply(401,{error:'A valid private edit link is required.'});
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(match[1]));
 const hash=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
 try{
 if(request.method==='GET'){
 const row=await env.DB.prepare('SELECT data, version FROM boards WHERE token_hash = ?').bind(hash).first();
 return row?reply(200,{data:JSON.parse(row.data),version:row.version}):reply(404,{error:'Board not found. Check your private link.'});
 }
 if(!['POST','PUT'].includes(request.method))return reply(405,{error:'Method not allowed'});
 if(!request.headers.get('Content-Type')?.startsWith('application/json'))return reply(415,{error:'JSON required'});
 const reader=request.body?.getReader();if(!reader)return reply(400,{error:'Body required'});
 let size=0;const chunks=[];
 for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>MAX){await reader.cancel();return reply(413,{error:'Board too large'});}chunks.push(value);}
 const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
 let data;try{data=normalize(validate(JSON.parse(new TextDecoder().decode(bytes))));}catch{return reply(400,{error:'Invalid board data or limits exceeded'});}
 const body=JSON.stringify(data);
 if(request.method==='POST'){
 // A hard storage cap limits anonymous creation abuse; no public board index.
 const result=await env.DB.prepare('INSERT OR IGNORE INTO boards (token_hash,data) SELECT ?,? WHERE (SELECT COUNT(*) FROM boards)<1000').bind(hash,body).run();
 return result.meta.changes?reply(201,{data,version:1}):reply(409,{error:'Board already exists or creation limit reached'});
 }
 const version=request.headers.get('If-Match');
 if(!/^\d{1,12}$/.test(version||''))return reply(428,{error:'Version required'});
 const result=await env.DB.prepare('UPDATE boards SET data=?,version=version+1,updated_at=CURRENT_TIMESTAMP WHERE token_hash=? AND version=?').bind(body,hash,Number(version)).run();
 if(result.meta.changes)return reply(200,{data,version:Number(version)+1});
 const exists=await env.DB.prepare('SELECT version FROM boards WHERE token_hash=?').bind(hash).first();
 return exists?reply(409,{error:'Changed on another device. Reload latest before editing.'}):reply(404,{error:'Board not found'});
 }catch{return reply(503,{error:'Sync is temporarily unavailable. Your changes have not been confirmed.'});}
}};
