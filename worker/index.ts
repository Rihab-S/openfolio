import {blank,validSlug,validatePortfolio, type Portfolio} from '../src/model';
interface Env {DB:D1Database;ASSETS:Fetcher;GITHUB_CLIENT_ID:string;GITHUB_CLIENT_SECRET:string}
const json=(data:unknown,status=200,headers:Record<string,string>={})=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers}});
const fail=(message:string,status=400)=>json({error:message},status);
const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');
const hash=async(s:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
function cookie(req:Request,key:string){return req.headers.get('Cookie')?.split(';').map(x=>x.trim()).find(x=>x.startsWith(key+'='))?.slice(key.length+1)||'';}
function setCookie(req:Request,key:string,value:string,age:number){return `${key}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${new URL(req.url).protocol==='https:'?'; Secure':''}`;}
function redirect(req:Request,path:string,cookies:string[]=[]){const h=new Headers({'Location':new URL(path,req.url).toString(),'Cache-Control':'no-store'});for(const c of cookies)h.append('Set-Cookie',c);return new Response(null,{status:302,headers:h});}
async function user(req:Request,env:Env){const token=cookie(req,'of_session');if(!/^[a-f0-9]{64}$/.test(token))return null;return env.DB.prepare('SELECT users.id, users.login FROM sessions JOIN users ON sessions.user_id=users.id WHERE token_hash=? AND expires_at>?').bind(await hash(token),Date.now()).first<{id:string;login:string}>();}
async function body(req:Request){if(!req.headers.get('Content-Type')?.startsWith('application/json'))throw new Error('JSON requis.');if(Number(req.headers.get('Content-Length')||0)>100000)throw new Error('Portfolio trop volumineux.');const reader=req.body?.getReader();if(!reader)throw new Error('Corps manquant.');let n=0;const chunks:Uint8Array[]=[];while(true){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>100000){await reader.cancel();throw new Error('Portfolio trop volumineux.');}chunks.push(value);}const all=new Uint8Array(n);let offset=0;for(const c of chunks){all.set(c,offset);offset+=c.length;}return JSON.parse(new TextDecoder().decode(all));}
type Row={slug:string;draft:string;published:string|null;updated_at:number};
function saved(r:Row){return {slug:r.slug,draft:JSON.parse(r.draft),published:!!r.published,updatedAt:r.updated_at};}
async function api(req:Request,env:Env):Promise<Response>{
 const url=new URL(req.url),p=url.pathname,m=req.method;
 if(!['GET','HEAD'].includes(m)&&req.headers.get('Origin')!==url.origin)return fail('Origine non autorisée.',403);
 if(p==='/api/auth/github'&&m==='GET'){
  if(!env.GITHUB_CLIENT_ID||!env.GITHUB_CLIENT_SECRET)return fail('Connexion GitHub non configurée.',503);
  const state=random(),auth=new URL('https://github.com/login/oauth/authorize');auth.searchParams.set('client_id',env.GITHUB_CLIENT_ID);auth.searchParams.set('redirect_uri',url.origin+'/api/auth/callback');auth.searchParams.set('state',state);return new Response(null,{status:302,headers:{Location:auth.toString(),'Set-Cookie':setCookie(req,'of_state',state,600),'Cache-Control':'no-store'}});
 }
 if(p==='/api/auth/callback'&&m==='GET'){
  const state=cookie(req,'of_state'),code=url.searchParams.get('code');const clear=setCookie(req,'of_state','',0);
  if(!state||state!==url.searchParams.get('state')||!code)return redirect(req,'/?auth=error',[clear]);
  try{
   const exchange=await fetch('https://github.com/login/oauth/access_token',{method:'POST',headers:{Accept:'application/json','Content-Type':'application/json'},body:JSON.stringify({client_id:env.GITHUB_CLIENT_ID,client_secret:env.GITHUB_CLIENT_SECRET,code,redirect_uri:url.origin+'/api/auth/callback'})});
   const data=await exchange.json() as {access_token?:string};if(!exchange.ok||!data.access_token)throw new Error();
   const response=await fetch('https://api.github.com/user',{headers:{Authorization:'Bearer '+data.access_token,Accept:'application/vnd.github+json','User-Agent':'OpenFolio'}});
   const profile=await response.json() as {id?:number;login?:string};if(!response.ok||!Number.isSafeInteger(profile.id)||!profile.login)throw new Error();
   const id='github:'+profile.id,token=random(),now=Date.now();
   await env.DB.batch([env.DB.prepare('INSERT INTO users (id,login,created_at) VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET login=excluded.login').bind(id,profile.login,now),env.DB.prepare('DELETE FROM sessions WHERE expires_at<=?').bind(now),env.DB.prepare('INSERT INTO sessions VALUES (?,?,?)').bind(await hash(token),id,now+7*86400000)]);
   return redirect(req,'/',[clear,setCookie(req,'of_session',token,604800)]);
  }catch{return redirect(req,'/?auth=error',[clear]);}
 }
 if(p.startsWith('/api/public/')&&m==='GET'){const slug=p.slice(12);if(!validSlug(slug))return fail('Portfolio introuvable.',404);const row=await env.DB.prepare('SELECT published FROM portfolios WHERE slug=? AND published IS NOT NULL').bind(slug).first<{published:string}>();return row?json({slug,portfolio:JSON.parse(row.published)}):fail('Portfolio introuvable.',404);}
 const u=await user(req,env);
 if(p==='/api/me'&&m==='GET')return json({user:u?{login:u.login}:null});
 if(p==='/api/logout'&&m==='POST'){const token=cookie(req,'of_session');if(u)await env.DB.prepare('DELETE FROM sessions WHERE token_hash=?').bind(await hash(token)).run();return json({ok:true},200,{'Set-Cookie':setCookie(req,'of_session','',0)});}
 if(!u)return fail('Connectez-vous pour continuer.',401);
 if(p==='/api/account'&&m==='DELETE'){await env.DB.batch([env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(u.id),env.DB.prepare('DELETE FROM portfolios WHERE user_id=?').bind(u.id),env.DB.prepare('DELETE FROM users WHERE id=?').bind(u.id)]);return json({ok:true},200,{'Set-Cookie':setCookie(req,'of_session','',0)});}
 if(p==='/api/portfolio'&&m==='GET'){const r=await env.DB.prepare('SELECT * FROM portfolios WHERE user_id=?').bind(u.id).first<Row>();return json({saved:r?saved(r):null});}
 if(p==='/api/portfolio'&&m==='DELETE'){await env.DB.prepare('DELETE FROM portfolios WHERE user_id=?').bind(u.id).run();return json({ok:true});}
 if(p==='/api/portfolio'&&m==='PUT'){
  let data:{slug?:unknown;draft?:unknown;publish?:unknown};let draft:Portfolio;
  try{data=await body(req);if(!data||typeof data!=='object'||!validSlug(data.slug))return fail('Adresse : 3 à 40 caractères, lettres minuscules, chiffres et tirets.');draft=validatePortfolio(data.draft);if(data.publish===true&&(!draft.name||!draft.role))return fail('Le nom et le titre sont nécessaires pour publier.');}catch(e){return fail(e instanceof Error?e.message:'Données invalides.');}
  const slug=data.slug as string,now=Date.now(),content=JSON.stringify(draft);
  // A published URL stays fixed until explicit unpublication.
  const current=await env.DB.prepare('SELECT slug,published FROM portfolios WHERE user_id=?').bind(u.id).first<{slug:string;published:string|null}>();
  if(current?.published&&current.slug!==slug)return fail('Dépubliez avant de modifier votre adresse.',409);
  try{await env.DB.prepare('INSERT INTO portfolios (user_id,slug,draft,published,updated_at) VALUES (?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET slug=excluded.slug,draft=excluded.draft,published=CASE WHEN ?=1 THEN excluded.published ELSE portfolios.published END,updated_at=excluded.updated_at WHERE portfolios.published IS NULL OR portfolios.slug=excluded.slug').bind(u.id,slug,content,data.publish===true?content:null,now,data.publish===true?1:0).run();}
  catch(e){if(String(e).includes('UNIQUE constraint failed'))return fail('Cette adresse est déjà utilisée.',409);throw e;}
  const row=await env.DB.prepare('SELECT * FROM portfolios WHERE user_id=?').bind(u.id).first<Row>();if(!row||row.slug!==slug)return fail('Dépubliez avant de modifier votre adresse.',409);return json({saved:saved(row)});
 }
 if(p==='/api/unpublish'&&m==='POST'){await env.DB.prepare('UPDATE portfolios SET published=NULL WHERE user_id=?').bind(u.id).run();return json({ok:true});}
 return fail('Route inconnue.',404);
}
export default {async fetch(req:Request,env:Env){if(!new URL(req.url).pathname.startsWith('/api/'))return env.ASSETS.fetch(req);try{return await api(req,env);}catch(e){console.error('OpenFolio API',e instanceof Error?e.name:'error');return fail('Service temporairement indisponible. Réessayez.',503);}}};
