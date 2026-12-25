import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {build} from 'esbuild';
import {Miniflare} from 'miniflare';
import {sample} from '../src/model.ts';
test('Worker + D1: ownership, private draft, publish, unique URL, unpublish and deletion',async()=>{
 const bundle=await build({entryPoints:['worker/index.ts'],bundle:true,format:'esm',platform:'browser',write:false});
 const mf=new Miniflare({modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-07-30',d1Databases:{DB:'openfolio-test'}});
 try{
  const db=await mf.getD1Database('DB');
  const sql=await readFile('migrations/0001_init.sql','utf8');
  for(const statement of sql.split(';').map(s=>s.trim()).filter(Boolean))await db.prepare(statement).run();
  const tokens=['a'.repeat(64),'b'.repeat(64)];
  for(let i=0;i<2;i++){await db.prepare('INSERT INTO users VALUES (?,?,?)').bind('u'+i,'user'+i,Date.now()).run();await db.prepare('INSERT INTO sessions VALUES (?,?,?)').bind(createHash('sha256').update(tokens[i]).digest('hex'),'u'+i,Date.now()+3600000).run();}
  const call=(path:string,method='GET',index?:number,data?:unknown,origin='http://localhost')=>mf.dispatchFetch('http://localhost/api'+path,{method,headers:{Origin:origin,...(index===undefined?{}:{Cookie:'of_session='+tokens[index]}),...(data===undefined?{}:{'Content-Type':'application/json'})},body:data===undefined?undefined:JSON.stringify(data)});
  assert.equal((await call('/portfolio')).status,401);
  assert.equal((await call('/portfolio','PUT',0,{slug:'camille',draft:sample},'https://evil.example')).status,403);
  assert.equal((await call('/portfolio','PUT',0,{slug:'camille',draft:sample})).status,200);
  assert.equal((await call('/public/camille')).status,404);
  assert.deepEqual(await (await call('/portfolio','GET',1)).json(),{saved:null});
  assert.equal((await call('/portfolio','PUT',1,{slug:'camille',draft:sample})).status,409);
  assert.equal((await call('/portfolio','PUT',0,{slug:'camille',draft:sample,publish:true})).status,200);
  const published=await (await call('/public/camille')).json() as {portfolio:{name:string}};
  assert.equal(published.portfolio.name,sample.name);
  assert.equal((await call('/portfolio','PUT',0,{slug:'camille',draft:{...sample,name:'Private edit'}})).status,200);
  const stillPublished=await (await call('/public/camille')).json() as {portfolio:{name:string}};
  assert.equal(stillPublished.portfolio.name,sample.name);
  assert.equal((await call('/portfolio','PUT',0,{slug:'new-address',draft:sample})).status,409);
  assert.equal((await call('/unpublish','POST',0)).status,200);
  assert.equal((await call('/public/camille')).status,404);
  assert.equal((await call('/portfolio','PUT',0,{slug:'new-address',draft:sample,publish:true})).status,200);
  assert.equal((await call('/public/new-address')).status,200);
  assert.equal((await call('/account','DELETE',0)).status,200);
  assert.equal((await call('/public/new-address')).status,404);
  assert.equal((await call('/portfolio','GET',0)).status,401);
 }finally{await mf.dispose();}
});
