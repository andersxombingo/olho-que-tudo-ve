import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LOTTERIES, getLottery } from './src/lotteries.js';
import { normalizeDraw, analyzeHistory, jackpotOdds } from './src/stats.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.join(__dirname, 'public');
const PORT = Number(process.env.PORT || 3000);
const CACHE_TTL = 5 * 60 * 1000;
const cache = new Map();
const MIME = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.json':'application/json; charset=utf-8', '.webmanifest':'application/manifest+json; charset=utf-8', '.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.svg':'image/svg+xml', '.webp':'image/webp' };
const CAIXA_BASE = 'https://servicebus2.caixa.gov.br/portaldeloterias/api';
const MIRROR_BASE = 'https://loteriascaixa-api.herokuapp.com/api';
let caixaCooldownUntil = 0;

function sendJson(res, status, body) {
  res.writeHead(status, { 'content-type':'application/json; charset=utf-8', 'cache-control':'no-store' });
  res.end(JSON.stringify(body));
}
function cacheGet(key){ const entry=cache.get(key); return entry && Date.now()-entry.at<CACHE_TTL ? entry.value : null; }
function cacheSet(key,value){ cache.set(key,{at:Date.now(),value}); }

async function fetchJson(url, { headers={}, timeoutMs=6500 } = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { headers, signal: controller.signal, redirect:'follow' });
    const text = await response.text();
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    try { return JSON.parse(text); }
    catch { throw new Error('Resposta não veio em JSON'); }
  } finally { clearTimeout(timeout); }
}

async function fetchCaixa(apiSlug, contest) {
  if (Date.now() < caixaCooldownUntil) throw new Error('CAIXA temporariamente indisponível para este servidor');
  const url = contest ? `${CAIXA_BASE}/${apiSlug}/${contest}` : `${CAIXA_BASE}/${apiSlug}`;
  const headers = {
    accept:'application/json, text/plain, */*',
    'accept-language':'pt-BR,pt;q=0.9,en;q=0.7',
    origin:'https://loterias.caixa.gov.br',
    referer:'https://loterias.caixa.gov.br/',
    'user-agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/151 Safari/537.36'
  };
  try {
    return await fetchJson(url, { headers, timeoutMs:5500 });
  } catch (error) {
    caixaCooldownUntil = Date.now() + 5 * 60 * 1000;
    throw error;
  }
}

async function fetchMirror(apiSlug, contest) {
  const endpoint = contest ? String(contest) : 'latest';
  return fetchJson(`${MIRROR_BASE}/${apiSlug}/${endpoint}`, { timeoutMs:7500 });
}

async function fetchLotteryData(apiSlug, contest, { preferMirror=false } = {}) {
  const key = `${apiSlug}:${contest || 'latest'}`;
  const cached = cacheGet(key);
  if (cached) return cached;
  const attempts = preferMirror
    ? [['espelho', () => fetchMirror(apiSlug, contest)], ['caixa', () => fetchCaixa(apiSlug, contest)]]
    : [['caixa', () => fetchCaixa(apiSlug, contest)], ['espelho', () => fetchMirror(apiSlug, contest)]];
  const errors = [];
  for (const [source, fn] of attempts) {
    try {
      const data = await fn();
      const value = { data, source };
      cacheSet(key, value);
      return value;
    } catch (error) { errors.push(`${source}: ${error.message}`); }
  }
  throw new Error(errors.join(' | '));
}

async function mapLimit(items,limit,mapper){
  const out=new Array(items.length); let cursor=0;
  async function worker(){ while(cursor<items.length){ const i=cursor++; try{ out[i]=await mapper(items[i],i); }catch{ out[i]=null; } } }
  await Promise.all(Array.from({length:Math.min(limit,items.length)},worker));
  return out;
}

async function serveStatic(req,res,urlPath){
  let rel=urlPath==='/'?'index.html':urlPath.replace(/^\/+/, '');
  let target=path.resolve(PUBLIC_DIR,rel);
  if(!target.startsWith(PUBLIC_DIR)) return false;
  try{
    const stat=await fs.stat(target); if(!stat.isFile()) return false;
    const body=await fs.readFile(target); const ext=path.extname(target).toLowerCase();
    res.writeHead(200,{'content-type':MIME[ext]||'application/octet-stream','cache-control':ext==='.html'?'no-cache':'public, max-age=3600'});res.end(body);return true;
  }catch{return false;}
}

async function handleApi(req,res,pathname,searchParams){
  if(pathname==='/api/health'){ sendJson(res,200,{ok:true,version:'LV-003',caixaCooldown:Date.now()<caixaCooldownUntil}); return true; }
  if(pathname==='/api/lotteries'){ sendJson(res,200,Object.values(LOTTERIES).map(l=>({...l,odds:jackpotOdds(l)}))); return true; }

  let m=pathname.match(/^\/api\/results\/([^/]+)\/latest$/);
  if(m){
    try{
      const config=getLottery(m[1]);
      const fetched=await fetchLotteryData(config.apiSlug);
      sendJson(res,200,{ok:true,lottery:config,result:normalizeDraw(fetched.data),source:fetched.source});
    }catch(error){ sendJson(res,502,{ok:false,error:'Não foi possível consultar o resultado agora.',detail:error.message}); }
    return true;
  }

  m=pathname.match(/^\/api\/results\/([^/]+)\/(\d+)$/);
  if(m){
    try{
      const config=getLottery(m[1]);
      const fetched=await fetchLotteryData(config.apiSlug,Number(m[2]),{preferMirror:true});
      sendJson(res,200,{ok:true,lottery:config,result:normalizeDraw(fetched.data),source:fetched.source});
    }catch(error){ sendJson(res,502,{ok:false,error:'Concurso não encontrado ou serviço indisponível.',detail:error.message}); }
    return true;
  }

  m=pathname.match(/^\/api\/history\/([^/]+)$/);
  if(m){
    try{
      const config=getLottery(m[1]);
      const requested=Math.max(10,Math.min(500,Number(searchParams.get('limit'))||20));
      const latestFetched=await fetchLotteryData(config.apiSlug);
      const latestDraw=normalizeDraw(latestFetched.data);
      const latest=latestDraw.contest;
      if(!latest) throw new Error('Número do último concurso não identificado');
      const contests=Array.from({length:requested},(_,i)=>latest-i).filter(n=>n>0);
      const fetchedDraws=await mapLimit(contests,8,n=>fetchLotteryData(config.apiSlug,n,{preferMirror:true}));
      const draws=fetchedDraws.filter(Boolean).map(x=>normalizeDraw(x.data)).filter(d=>d.contest&&d.numbers.length);
      if(!draws.length) throw new Error('Nenhum concurso histórico foi carregado');
      const mirrorCount=fetchedDraws.filter(x=>x?.source==='espelho').length;
      sendJson(res,200,{ok:true,lottery:config,latest,draws,stats:analyzeHistory(draws,config),source:mirrorCount?'misto':'caixa',mirrorCount});
    }catch(error){ sendJson(res,502,{ok:false,error:'Não foi possível montar o histórico agora.',detail:error.message}); }
    return true;
  }
  return false;
}

const server=http.createServer(async (req,res)=>{
  try{
    if(req.method!=='GET'){ sendJson(res,405,{ok:false,error:'Método não permitido.'}); return; }
    const url=new URL(req.url,`http://${req.headers.host||'localhost'}`);
    if(url.pathname.startsWith('/api/')){ const handled=await handleApi(req,res,url.pathname,url.searchParams); if(!handled)sendJson(res,404,{ok:false,error:'Rota não encontrada.'}); return; }
    if(await serveStatic(req,res,url.pathname)) return;
    await serveStatic(req,res,'/');
  }catch(error){ sendJson(res,500,{ok:false,error:'Erro interno.',detail:error.message}); }
});
server.listen(PORT,'0.0.0.0',()=>console.log(`Olho que Tudo Vê LV-003 em http://localhost:${PORT}`));
