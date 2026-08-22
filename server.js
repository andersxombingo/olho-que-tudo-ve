import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import { LOTTERIES, getLottery } from './src/lotteries.js';
import { normalizeDraw, analyzeHistory, jackpotOdds } from './src/stats.js';
import { parseDeuNoPosteArchiveHtml, parseDeuNoPosteSummaryHtml, dedupeExtractions, analyzeBichoHistory } from './src/bicho.js';

const __filename=fileURLToPath(import.meta.url);
const __dirname=path.dirname(__filename);
const PUBLIC_DIR=path.join(__dirname,'public');
const PORT=Number(process.env.PORT||3000);
const CACHE_TTL=10*60*1000;
const cache=new Map();
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.webmanifest':'application/manifest+json; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.svg':'image/svg+xml','.webp':'image/webp'};
const CAIXA='https://servicebus2.caixa.gov.br/portaldeloterias/api';
const ALT='https://loteriascaixa-api.herokuapp.com/api';
const GUIDI='https://api.guidi.dev.br/loteria';

const APP_VERSION='LV-019';
const ADMIN_USER=process.env.ADMIN_USER||'admin';
const ADMIN_PASSWORD_HASH=process.env.ADMIN_PASSWORD
  ?crypto.createHash('sha256').update(process.env.ADMIN_PASSWORD).digest('hex')
  :'e849a4933a36b4e9eaec7af21bed68a4f4fd67b9afbafc33165e9a2f663f1082';
const SESSION_COOKIE='olho_session';
const SESSION_TTL=12*60*60*1000;
const sessions=new Map();
let dataFilePromise=null;

async function resolveDataFile(){
  if(dataFilePromise)return dataFilePromise;
  dataFilePromise=(async()=>{
    const candidates=[process.env.DATA_DIR,process.env.RENDER?'/var/data':null,path.join(__dirname,'.data')].filter(Boolean);
    for(const dir of candidates){
      try{await fs.mkdir(dir,{recursive:true});const probe=path.join(dir,'.write-test');await fs.writeFile(probe,'ok');await fs.unlink(probe);return path.join(dir,'olho-users.json');}catch{}
    }
    throw new Error('Nenhum diretório gravável para os dados.');
  })();
  return dataFilePromise;
}
async function readUserData(){
  const file=await resolveDataFile();
  try{const raw=await fs.readFile(file,'utf8');const parsed=JSON.parse(raw);if(parsed&&typeof parsed==='object')return parsed;}catch(e){if(e.code!=='ENOENT')console.error('Falha ao ler dados:',e.message)}
  return {users:{}};
}
async function writeUserData(data){
  const file=await resolveDataFile(),tmp=`${file}.tmp`;
  await fs.writeFile(tmp,JSON.stringify(data,null,2),'utf8');
  await fs.rename(tmp,file);
}
let userWriteChain=Promise.resolve();
function mutateUserData(mutator){userWriteChain=userWriteChain.then(async()=>{const data=await readUserData();const result=await mutator(data);await writeUserData(data);return result;});return userWriteChain;}
function parseCookies(req){const out={};for(const part of String(req.headers.cookie||'').split(';')){const i=part.indexOf('=');if(i<0)continue;const k=part.slice(0,i).trim(),v=part.slice(i+1).trim();if(k)out[k]=decodeURIComponent(v)}return out;}
function currentUser(req){const token=parseCookies(req)[SESSION_COOKIE];if(!token)return null;const s=sessions.get(token);if(!s||s.expiresAt<Date.now()){if(token)sessions.delete(token);return null;}s.expiresAt=Date.now()+SESSION_TTL;return s.user;}
function setSessionCookie(res,token){const secure=process.env.NODE_ENV==='production'||process.env.RENDER?' Secure;':'';res.setHeader('Set-Cookie',`${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax;${secure}`)}
function clearSessionCookie(res){const secure=process.env.NODE_ENV==='production'||process.env.RENDER?' Secure;':'';res.setHeader('Set-Cookie',`${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0;${secure}`)}
function safeEqualHex(a,b){try{const aa=Buffer.from(a,'hex'),bb=Buffer.from(b,'hex');return aa.length===bb.length&&crypto.timingSafeEqual(aa,bb)}catch{return false}}
async function readJsonBody(req,max=1024*1024){let size=0,buf='';for await(const chunk of req){size+=chunk.length;if(size>max)throw new Error('Corpo da requisição muito grande.');buf+=chunk.toString('utf8')}if(!buf)return{};try{return JSON.parse(buf)}catch{throw new Error('JSON inválido.')}}
function requireAuth(req,res){const user=currentUser(req);if(!user){sendJson(res,401,{ok:false,error:'Login necessário.'});return null;}return user;}
function sanitizeGames(items=[]){if(!Array.isArray(items))return[];const out=[],seen=new Set();for(const g of items.slice(0,5000)){const nums=[...new Set((g?.numbers||[]).map(Number).filter(Number.isFinite))].sort((a,b)=>a-b);if(!nums.length)continue;const key=nums.join('-');if(seen.has(key))continue;seen.add(key);out.push({id:String(g?.id||`g-${Date.now()}-${out.length}`),numbers:nums,source:String(g?.source||'manual').slice(0,32),createdAt:g?.createdAt||new Date().toISOString()});}return out;}

const BICHO_HISTORY_TTL=4*60*60*1000;
const DEU_BASE='https://www.ojogodobicho.com';
let bichoHistoryState={data:[],updatedAt:0,loading:false,error:null,daysScanned:0,source:'Deu no Poste'};
let bichoBuildPromise=null;

async function fetchText(url,{headers={},timeoutMs=6500}={}){
  const c=new AbortController(),t=setTimeout(()=>c.abort(),timeoutMs);
  try{
    const r=await fetch(url,{headers:{accept:'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8','accept-language':'pt-BR,pt;q=0.9,en;q=0.6','cache-control':'no-cache',pragma:'no-cache',referer:'https://www.ojogodobicho.com/','user-agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36',...headers},signal:c.signal,redirect:'follow'});
    if(!r.ok)throw new Error(`HTTP ${r.status}`);
    return await r.text();
  }finally{clearTimeout(t);}
}
function brasiliaTodayISO(){const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).filter(x=>x.type!=='literal').map(x=>[x.type,x.value]));return `${parts.year}-${parts.month}-${parts.day}`;}
function minusDaysISO(iso,days){const d=new Date(`${iso}T12:00:00Z`);d.setUTCDate(d.getUTCDate()-days);return d.toISOString().slice(0,10);}
function archiveUrl(dateISO){const[y,m,d]=dateISO.split('-');return `${DEU_BASE}/resultado/${y}/${m}/${d}/`;}
async function fetchDeuDay(dateISO){
  try{const html=await fetchText(archiveUrl(dateISO),{timeoutMs:6500});const rows=parseDeuNoPosteArchiveHtml(html,dateISO);if(rows.length)return rows;}catch{}
  // Para o dia atual, tenta também a página principal, que costuma ser atualizada antes do arquivo diário.
  if(dateISO===brasiliaTodayISO()){
    try{const html=await fetchText(`${DEU_BASE}/deu_no_poste.htm`,{timeoutMs:6500});const rows=parseDeuNoPosteSummaryHtml(html,dateISO);if(rows.length)return rows;}catch{}
  }
  return [];
}
async function buildDeuHistory(target=1000){
  const today=brasiliaTodayISO(),out=[];let offset=0,failStreak=0;
  bichoHistoryState={...bichoHistoryState,loading:true,error:null,source:'Deu no Poste'};
  try{
    // ~6 extrações por dia; 240 dias dão folga suficiente para alcançar 1.000 extrações.
    while(out.length<target&&offset<240){
      const dates=Array.from({length:6},(_,i)=>minusDaysISO(today,offset+i));
      const pages=await Promise.all(dates.map(d=>fetchDeuDay(d)));
      const added=pages.flat();out.push(...added);offset+=dates.length;
      failStreak=added.length?0:failStreak+1;
      const clean=dedupeExtractions(out);
      bichoHistoryState={data:clean.slice(0,target),updatedAt:bichoHistoryState.updatedAt,loading:true,error:null,daysScanned:offset,source:'Deu no Poste'};
      if(clean.length>=target)break;
      // Se várias faixas seguidas não retornarem nada, evita centenas de chamadas inúteis.
      if(failStreak>=6&&clean.length===0)break;
      await new Promise(r=>setTimeout(r,120));
    }
    const data=dedupeExtractions(out).slice(0,target);
    bichoHistoryState={data,updatedAt:Date.now(),loading:false,error:data.length?null:'Nenhuma extração foi encontrada no Deu no Poste. A fonte pode estar temporariamente bloqueando consultas automáticas.',daysScanned:offset,source:'Deu no Poste'};
    return data;
  }catch(e){bichoHistoryState={...bichoHistoryState,loading:false,error:e.message||'Falha ao atualizar o histórico Deu no Poste.',source:'Deu no Poste'};return bichoHistoryState.data;}
  finally{bichoBuildPromise=null;}
}
function ensureDeuHistory({force=false,target=1000}={}){
  const stale=Date.now()-bichoHistoryState.updatedAt>BICHO_HISTORY_TTL;
  if(force)bichoHistoryState={data:[],updatedAt:0,loading:false,error:null,daysScanned:0,source:'Deu no Poste'};
  if((force||stale||bichoHistoryState.data.length<target)&&!bichoBuildPromise)bichoBuildPromise=buildDeuHistory(target);
  return bichoBuildPromise;
}
async function waitForDeuFirstBatch(maxMs=6500){
  const started=Date.now();
  while(Date.now()-started<maxMs){if(bichoHistoryState.data.length||!bichoHistoryState.loading)return;await new Promise(r=>setTimeout(r,250));}
}

function sendJson(res,status,body){res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});res.end(JSON.stringify(body));}
function cacheGet(k){const e=cache.get(k);return e&&Date.now()-e.at<CACHE_TTL?e.value:null;}
function cacheSet(k,v){cache.set(k,{at:Date.now(),value:v});}
async function fetchJson(url,{headers={},timeoutMs=7500}={}){const c=new AbortController(),t=setTimeout(()=>c.abort(),timeoutMs);try{const r=await fetch(url,{headers,signal:c.signal,redirect:'follow'});const text=await r.text();if(!r.ok)throw new Error(`HTTP ${r.status}`);try{return JSON.parse(text)}catch{throw new Error('Resposta inválida');}}finally{clearTimeout(t);}}
async function fromCaixa(slug,contest){const url=contest?`${CAIXA}/${slug}/${contest}`:`${CAIXA}/${slug}`;return fetchJson(url,{headers:{accept:'application/json, text/plain, */*','accept-language':'pt-BR,pt;q=0.9',origin:'https://loterias.caixa.gov.br',referer:'https://loterias.caixa.gov.br/','user-agent':'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/151 Safari/537.36'},timeoutMs:6500});}
async function fromAlt(slug,contest){return fetchJson(`${ALT}/${slug}/${contest||'latest'}`,{headers:{accept:'application/json','user-agent':'OlhoQueTudoVe/0.5'},timeoutMs:7000});}
async function fromGuidi(slug,contest){return fetchJson(`${GUIDI}/${slug}/${contest||'ultimo'}`,{timeoutMs:6500});}
function drawNumber(data){return Number(data?.numero??data?.concurso??0)||0;}
async function bestLatest(slug){
  const key=`${slug}:latest`,cached=cacheGet(key); if(cached)return cached;
  const attempts=await Promise.allSettled([fromCaixa(slug),fromAlt(slug)]);
  const good=[];
  if(attempts[0].status==='fulfilled')good.push({data:attempts[0].value,source:'caixa'});
  if(attempts[1].status==='fulfilled')good.push({data:attempts[1].value,source:'alternativa'});
  if(!good.length){try{good.push({data:await fromGuidi(slug),source:'contingencia'})}catch{}}
  if(!good.length)throw new Error('Nenhuma fonte respondeu');
  good.sort((a,b)=>drawNumber(b.data)-drawNumber(a.data));
  const value=good[0]; cacheSet(key,value); return value;
}
async function specific(slug,contest){
  const key=`${slug}:${contest}`,cached=cacheGet(key);if(cached)return cached;
  const sources=[['alternativa',()=>fromAlt(slug,contest)],['caixa',()=>fromCaixa(slug,contest)],['contingencia',()=>fromGuidi(slug,contest)]];
  const errors=[];
  for(const[source,fn]of sources){try{const data=await fn();const n=drawNumber(data);if(n&&n!==Number(contest))throw new Error(`concurso retornado ${n}`);const value={data,source};cacheSet(key,value);return value;}catch(e){errors.push(`${source}: ${e.message}`);}}
  throw new Error(errors.join(' | '));
}
async function mapLimit(items,limit,mapper){const out=new Array(items.length);let cursor=0;async function worker(){while(cursor<items.length){const i=cursor++;try{out[i]=await mapper(items[i],i);}catch{out[i]=null;}}}await Promise.all(Array.from({length:Math.min(limit,items.length)},worker));return out;}
async function serveStatic(req,res,urlPath){let rel=urlPath==='/'?'index.html':urlPath.replace(/^\/+/,''),target=path.resolve(PUBLIC_DIR,rel);if(!target.startsWith(PUBLIC_DIR))return false;try{const stat=await fs.stat(target);if(!stat.isFile())return false;const body=await fs.readFile(target),ext=path.extname(target).toLowerCase();const noCache=['.html','.css','.js','.webmanifest'].includes(ext)||path.basename(target)==='sw.js';res.writeHead(200,{'content-type':MIME[ext]||'application/octet-stream','cache-control':noCache?'no-store, no-cache, must-revalidate':'public, max-age=86400','pragma':noCache?'no-cache':undefined,'expires':noCache?'0':undefined});res.end(body);return true;}catch{return false;}}
async function handleApi(req,res,pathname,searchParams){
  if(pathname==='/api/health'){sendJson(res,200,{ok:true,version:APP_VERSION,bichoDeuNoPoste:{count:bichoHistoryState.data.length,loading:bichoHistoryState.loading,updatedAt:bichoHistoryState.updatedAt||null}});return true;}
  if(pathname==='/api/auth/session'&&req.method==='GET'){const user=currentUser(req);sendJson(res,200,{ok:true,authenticated:!!user,user:user||null});return true;}
  if(pathname==='/api/auth/login'&&req.method==='POST'){
    try{const body=await readJsonBody(req,16*1024),username=String(body.username||''),passwordHash=crypto.createHash('sha256').update(String(body.password||'')).digest('hex');if(username!==ADMIN_USER||!safeEqualHex(passwordHash,ADMIN_PASSWORD_HASH)){sendJson(res,401,{ok:false,error:'Usuário ou senha incorretos.'});return true;}const token=crypto.randomBytes(32).toString('hex');sessions.set(token,{user:ADMIN_USER,expiresAt:Date.now()+SESSION_TTL});setSessionCookie(res,token);sendJson(res,200,{ok:true,user:ADMIN_USER});}catch(e){sendJson(res,400,{ok:false,error:e.message||'Falha no login.'});}return true;
  }
  if(pathname==='/api/auth/logout'&&req.method==='POST'){const token=parseCookies(req)[SESSION_COOKIE];if(token)sessions.delete(token);clearSessionCookie(res);sendJson(res,200,{ok:true});return true;}
  if(pathname==='/api/games'&&req.method==='GET'){const user=requireAuth(req,res);if(!user)return true;const lottery=String(searchParams.get('lottery')||'').replace(/[^a-z0-9_-]/gi,'').slice(0,40);if(!lottery){sendJson(res,400,{ok:false,error:'Modalidade inválida.'});return true;}const data=await readUserData(),games=data.users?.[user]?.games?.[lottery]||[];sendJson(res,200,{ok:true,user,lottery,games});return true;}
  if(pathname==='/api/games'&&req.method==='PUT'){const user=requireAuth(req,res);if(!user)return true;try{const lottery=String(searchParams.get('lottery')||'').replace(/[^a-z0-9_-]/gi,'').slice(0,40);if(!lottery)throw new Error('Modalidade inválida.');const body=await readJsonBody(req,2*1024*1024),games=sanitizeGames(body.games);await mutateUserData(data=>{data.users=data.users||{};data.users[user]=data.users[user]||{games:{}};data.users[user].games=data.users[user].games||{};data.users[user].games[lottery]=games;data.users[user].updatedAt=new Date().toISOString();});sendJson(res,200,{ok:true,count:games.length,games});}catch(e){sendJson(res,400,{ok:false,error:e.message||'Falha ao salvar jogos.'});}return true;}
  if(!requireAuth(req,res))return true;
  if(pathname==='/api/bicho/deunoposte/history'){const requested=Math.max(50,Math.min(1000,Number(searchParams.get('limit'))||1000)),force=searchParams.get('refresh')==='1';ensureDeuHistory({force,target:1000});if(!bichoHistoryState.data.length&&bichoHistoryState.loading)await waitForDeuFirstBatch(6500);const rows=bichoHistoryState.data.slice(0,requested);sendJson(res,200,{ok:true,loading:bichoHistoryState.loading,count:rows.length,target:requested,daysScanned:bichoHistoryState.daysScanned,updatedAt:bichoHistoryState.updatedAt||null,error:bichoHistoryState.error,source:'Deu no Poste • RJ',sourceNote:'Fonte pública informativa: oJogodoBicho.com. Extrações do Rio de Janeiro; não é resultado da CAIXA.',extractions:rows,stats:rows.length?analyzeBichoHistory(rows):null});return true;}
  if(pathname==='/api/lotteries'){sendJson(res,200,Object.values(LOTTERIES).map(l=>({...l,odds:jackpotOdds(l)})));return true;}
  let m=pathname.match(/^\/api\/results\/([^/]+)\/latest$/);
  if(m){try{const config=getLottery(m[1]),f=await bestLatest(config.apiSlug);sendJson(res,200,{ok:true,lottery:config,result:normalizeDraw(f.data),source:f.source});}catch(e){sendJson(res,502,{ok:false,error:'Não foi possível consultar o resultado agora.',detail:e.message});}return true;}
  m=pathname.match(/^\/api\/results\/([^/]+)\/(\d+)$/);
  if(m){try{const config=getLottery(m[1]),f=await specific(config.apiSlug,Number(m[2]));sendJson(res,200,{ok:true,lottery:config,result:normalizeDraw(f.data),source:f.source});}catch(e){sendJson(res,502,{ok:false,error:'Concurso não encontrado ou serviço indisponível.',detail:e.message});}return true;}
  m=pathname.match(/^\/api\/history\/([^/]+)$/);
  if(m){try{const config=getLottery(m[1]),requested=Math.max(10,Math.min(500,Number(searchParams.get('limit'))||20)),latestF=await bestLatest(config.apiSlug),latestDraw=normalizeDraw(latestF.data),latest=latestDraw.contest;if(!latest)throw new Error('Último concurso não identificado');const contests=Array.from({length:requested},(_,i)=>latest-i).filter(n=>n>0),fetched=await mapLimit(contests,5,n=>specific(config.apiSlug,n)),draws=fetched.filter(Boolean).map(x=>normalizeDraw(x.data)).filter(d=>d.contest&&d.numbers.length);if(!draws.length)throw new Error('Histórico vazio');const sources=[...new Set(fetched.filter(Boolean).map(x=>x.source))];sendJson(res,200,{ok:true,lottery:config,latest,draws,stats:analyzeHistory(draws,config),source:sources.join('+')});}catch(e){sendJson(res,502,{ok:false,error:'Não foi possível montar o histórico agora.',detail:e.message});}return true;}
  return false;
}
const server=http.createServer(async(req,res)=>{try{const url=new URL(req.url,`http://${req.headers.host||'localhost'}`);if(url.pathname.startsWith('/api/')){const handled=await handleApi(req,res,url.pathname,url.searchParams);if(!handled)sendJson(res,404,{ok:false,error:'Rota não encontrada.'});return;}if(req.method!=='GET'){sendJson(res,405,{ok:false,error:'Método não permitido.'});return;}if(await serveStatic(req,res,url.pathname))return;await serveStatic(req,res,'/');}catch(e){sendJson(res,500,{ok:false,error:'Erro interno.',detail:e.message});}});
server.listen(PORT,'0.0.0.0',()=>console.log(`Olho que Tudo Vê ${APP_VERSION} em http://localhost:${PORT}`));
