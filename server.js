import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LOTTERIES, getLottery } from './src/lotteries.js';
import { normalizeDraw, analyzeHistory, jackpotOdds } from './src/stats.js';
import { parseBancasDfHtml, parseBichoCertoHtml, dedupeExtractions, analyzeBichoHistory } from './src/bicho.js';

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

const BICHO_HISTORY_TTL=4*60*60*1000;
let bichoHistoryState={data:[],updatedAt:0,loading:false,error:null,daysScanned:0};
let bichoBuildPromise=null;

async function fetchText(url,{headers={},timeoutMs=5000}={}){
  const c=new AbortController(),t=setTimeout(()=>c.abort(),timeoutMs);
  try{const r=await fetch(url,{headers:{accept:'text/html,application/xhtml+xml','accept-language':'pt-BR,pt;q=0.9','user-agent':'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/151 Safari/537.36',...headers},signal:c.signal,redirect:'follow'});if(!r.ok)throw new Error(`HTTP ${r.status}`);return await r.text();}finally{clearTimeout(t);}
}
function brasiliaTodayISO(){const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).filter(x=>x.type!=='literal').map(x=>[x.type,x.value]));return `${parts.year}-${parts.month}-${parts.day}`;}
function minusDaysISO(iso,days){const d=new Date(`${iso}T12:00:00Z`);d.setUTCDate(d.getUTCDate()-days);return d.toISOString().slice(0,10);}
function brDateFromISO(iso){const[y,m,d]=iso.split('-');return `${d}-${m}-${y}`;}
async function fetchLbrDay(dateISO){
  const today=brasiliaTodayISO();
  const primary=dateISO===today?'https://bancasdobicho.com.br/estados/jogo-do-bicho-distrito-federal':`https://bancasdobicho.com.br/estados/jogo-do-bicho-distrito-federal-${brDateFromISO(dateISO)}`;
  try{const html=await fetchText(primary,{timeoutMs:5000});const rows=parseBancasDfHtml(html,dateISO);if(rows.length)return rows;}catch{}
  if(dateISO===today){try{const html=await fetchText('https://www.bichocerto.com/resultados/lbr/brasilia/',{timeoutMs:5000});const rows=parseBichoCertoHtml(html,dateISO);if(rows.length)return rows;}catch{}}
  return [];
}
async function buildLbrHistory(target=1000){
  const today=brasiliaTodayISO(),out=[];let offset=0;
  bichoHistoryState={...bichoHistoryState,loading:true,error:null};
  try{
    while(out.length<target&&offset<120){
      const dates=Array.from({length:8},(_,i)=>minusDaysISO(today,offset+i));
      const pages=await Promise.all(dates.map(d=>fetchLbrDay(d)));
      out.push(...pages.flat());offset+=dates.length;
      const clean=dedupeExtractions(out);
      bichoHistoryState={data:clean.slice(0,target),updatedAt:bichoHistoryState.updatedAt,loading:true,error:null,daysScanned:offset};
      if(clean.length>=target)break;
    }
    const data=dedupeExtractions(out).slice(0,target);
    bichoHistoryState={data,updatedAt:Date.now(),loading:false,error:data.length?null:'Nenhuma extração LBR foi encontrada nas fontes consultadas.',daysScanned:offset};
    return data;
  }catch(e){bichoHistoryState={...bichoHistoryState,loading:false,error:e.message||'Falha ao atualizar base LBR.'};return bichoHistoryState.data;}
  finally{bichoBuildPromise=null;}
}
function ensureLbrHistory({force=false,target=1000}={}){
  const stale=Date.now()-bichoHistoryState.updatedAt>BICHO_HISTORY_TTL;
  if(force){bichoHistoryState={data:[],updatedAt:0,loading:false,error:null,daysScanned:0};}
  if((force||stale||bichoHistoryState.data.length<target)&&!bichoBuildPromise){bichoBuildPromise=buildLbrHistory(target);}
  return bichoBuildPromise;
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
  if(pathname==='/api/health'){sendJson(res,200,{ok:true,version:'LV-013',bichoLbr:{count:bichoHistoryState.data.length,loading:bichoHistoryState.loading,updatedAt:bichoHistoryState.updatedAt||null}});return true;}
  if(pathname==='/api/bicho/lbr/history'){const requested=Math.max(50,Math.min(1000,Number(searchParams.get('limit'))||1000)),force=searchParams.get('refresh')==='1';ensureLbrHistory({force,target:1000});const rows=bichoHistoryState.data.slice(0,requested);sendJson(res,200,{ok:true,loading:bichoHistoryState.loading,count:rows.length,target:requested,daysScanned:bichoHistoryState.daysScanned,updatedAt:bichoHistoryState.updatedAt||null,error:bichoHistoryState.error,source:'Bancas do Bicho / Bicho Certo',sourceNote:'Fontes públicas informativas; não é resultado oficial da CAIXA.',extractions:rows,stats:rows.length?analyzeBichoHistory(rows):null});return true;}
  if(pathname==='/api/lotteries'){sendJson(res,200,Object.values(LOTTERIES).map(l=>({...l,odds:jackpotOdds(l)})));return true;}
  let m=pathname.match(/^\/api\/results\/([^/]+)\/latest$/);
  if(m){try{const config=getLottery(m[1]),f=await bestLatest(config.apiSlug);sendJson(res,200,{ok:true,lottery:config,result:normalizeDraw(f.data),source:f.source});}catch(e){sendJson(res,502,{ok:false,error:'Não foi possível consultar o resultado agora.',detail:e.message});}return true;}
  m=pathname.match(/^\/api\/results\/([^/]+)\/(\d+)$/);
  if(m){try{const config=getLottery(m[1]),f=await specific(config.apiSlug,Number(m[2]));sendJson(res,200,{ok:true,lottery:config,result:normalizeDraw(f.data),source:f.source});}catch(e){sendJson(res,502,{ok:false,error:'Concurso não encontrado ou serviço indisponível.',detail:e.message});}return true;}
  m=pathname.match(/^\/api\/history\/([^/]+)$/);
  if(m){try{const config=getLottery(m[1]),requested=Math.max(10,Math.min(500,Number(searchParams.get('limit'))||20)),latestF=await bestLatest(config.apiSlug),latestDraw=normalizeDraw(latestF.data),latest=latestDraw.contest;if(!latest)throw new Error('Último concurso não identificado');const contests=Array.from({length:requested},(_,i)=>latest-i).filter(n=>n>0),fetched=await mapLimit(contests,5,n=>specific(config.apiSlug,n)),draws=fetched.filter(Boolean).map(x=>normalizeDraw(x.data)).filter(d=>d.contest&&d.numbers.length);if(!draws.length)throw new Error('Histórico vazio');const sources=[...new Set(fetched.filter(Boolean).map(x=>x.source))];sendJson(res,200,{ok:true,lottery:config,latest,draws,stats:analyzeHistory(draws,config),source:sources.join('+')});}catch(e){sendJson(res,502,{ok:false,error:'Não foi possível montar o histórico agora.',detail:e.message});}return true;}
  return false;
}
const server=http.createServer(async(req,res)=>{try{if(req.method!=='GET'){sendJson(res,405,{ok:false,error:'Método não permitido.'});return;}const url=new URL(req.url,`http://${req.headers.host||'localhost'}`);if(url.pathname.startsWith('/api/')){const handled=await handleApi(req,res,url.pathname,url.searchParams);if(!handled)sendJson(res,404,{ok:false,error:'Rota não encontrada.'});return;}if(await serveStatic(req,res,url.pathname))return;await serveStatic(req,res,'/');}catch(e){sendJson(res,500,{ok:false,error:'Erro interno.',detail:e.message});}});
server.listen(PORT,'0.0.0.0',()=>console.log(`Olho que Tudo Vê LV-013 em http://localhost:${PORT}`));
