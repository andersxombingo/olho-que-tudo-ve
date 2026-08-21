const state = { lotteries: [], lottery: null, latest: null, history: [], stats: null, limit: 20, scanned: [], generated: [] };
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const fmtMoney = n => new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL',maximumFractionDigits:0}).format(Number(n||0));
const fmtNum = n => new Intl.NumberFormat('pt-BR').format(Math.round(Number(n||0)));
const pad = n => String(n).padStart(2,'0');
const storageKey = () => `lotovision:games:${state.lottery?.slug || 'lotofacil'}`;

async function api(url){ const r = await fetch(url); const data = await r.json(); if(!r.ok || data.ok===false) throw new Error(data.error||'Falha ao carregar'); return data; }
function showStatus(message,type=''){ const el=$('#statusBar'); el.textContent=message; el.className=`status-bar ${type}`; if(!message) el.classList.add('hidden'); }
function setAccent(color){ document.documentElement.style.setProperty('--accent',color); }
function ballsHtml(numbers, hitSet){ return (numbers||[]).map(n=>`<span class="ball" ${hitSet?.has(Number(n))?'style="outline:2px solid #26d07c"':''}>${pad(n)}</span>`).join(''); }
function oddsText(value){ if(!value) return 'Cálculo especial'; return `1 em ${new Intl.NumberFormat('pt-BR',{maximumFractionDigits:0}).format(Math.round(value))}`; }

async function init(){
  bindEvents();
  try{
    const lotteries = await api('/api/lotteries'); state.lotteries = lotteries;
    $('#lotteryPicker').innerHTML = lotteries.map(l=>`<option value="${l.slug}">${l.name}</option>`).join('');
    const saved = localStorage.getItem('lotovision:lottery'); if(saved && lotteries.some(l=>l.slug===saved)) $('#lotteryPicker').value=saved;
    selectLottery($('#lotteryPicker').value);
  }catch(e){ showStatus(e.message,'error'); }
  if('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(()=>{});
}

function selectLottery(slug){
  state.lottery = state.lotteries.find(l=>l.slug===slug) || state.lotteries[0];
  if(!state.lottery) return;
  localStorage.setItem('lotovision:lottery',state.lottery.slug); setAccent(state.lottery.accent);
  $('#genPick').min=state.lottery.pickMin; $('#genPick').max=state.lottery.pickMax; $('#genPick').value=state.lottery.defaultPick;
  $('#manualHint').textContent=`${state.lottery.name}: digite entre ${state.lottery.pickMin} e ${state.lottery.pickMax} dezenas válidas.`;
  state.latest=null; state.history=[]; state.stats=null;
  renderGames(); showStatus('Carregando resultados em segundo plano. Você já pode usar o menu.');
  loadLatest(state.lottery.slug); loadHistory(state.limit,state.lottery.slug);
}

async function loadLatest(slug=state.lottery?.slug){
  if(!slug) return;
  try{
    $('#heroTitle').textContent='Carregando resultado…';
    const data=await api(`/api/results/${slug}/latest`);
    if(state.lottery?.slug!==slug) return;
    state.latest=data.result; renderLatest(); renderGames();
    if(data.source==='espelho') showStatus('A CAIXA bloqueou a consulta do servidor neste momento. Exibindo a cópia de segurança do resultado; tente atualizar novamente depois.');
    else showStatus('');
  }catch(e){
    if(state.lottery?.slug!==slug) return;
    $('#heroTitle').textContent='Resultado temporariamente indisponível';
    showStatus(`${e.message} O restante do programa continua disponível.`,'error');
  }
}
function renderLatest(){ const r=state.latest; if(!r)return; $('#heroTitle').textContent=`${state.lottery.name} • Concurso ${r.contest}`; $('#heroMeta').textContent=`Sorteio de ${r.date}${r.accumulated?' • Acumulou':''}`; let html=ballsHtml(r.numbers); if(r.secondNumbers?.length) html+=`<span style="width:100%;font-size:10px;color:#8fa6be;margin-top:5px">2º SORTEIO</span>${ballsHtml(r.secondNumbers)}`; $('#latestBalls').innerHTML=html; $('#estimatedPrize').textContent=fmtMoney(r.estimatedPrize); $('#nextDraw').textContent=r.nextDate?`Próximo sorteio: ${r.nextDate}`:'Próximo sorteio não informado'; $('#metricOdds').textContent=oddsText(state.lottery.odds); }

async function loadHistory(limit,slug=state.lottery?.slug){
  if(!slug) return;
  state.limit=Number(limit); $('#metricContests').textContent='…';
  try{
    const data=await api(`/api/history/${slug}?limit=${state.limit}`);
    if(state.lottery?.slug!==slug) return;
    state.history=data.draws; state.stats=data.stats; renderStats();
  }catch(e){
    if(state.lottery?.slug!==slug) return;
    $('#metricContests').textContent='—';
    if(!state.latest) showStatus(`${e.message} Você ainda pode usar Meus jogos, Ler por foto e Gerar jogos.`,'error');
  }
}
function renderStats(){ const s=state.stats;if(!s)return; $('#metricContests').textContent=fmtNum(s.contests); $('#metricRepeat').textContent=s.avgRepeat.toFixed(1); $('#metricParity').textContent=`${s.evenPct.toFixed(0)}% / ${s.oddPct.toFixed(0)}%`; $('#statAvgSum').textContent=s.avgSum.toFixed(1); $('#statHot').textContent=pad(s.hot[0]?.number??0); $('#statHotSub').textContent=`${s.hot[0]?.frequency??0} vezes em ${s.contests}`; $('#statDelayed').textContent=pad(s.delayed[0]?.number??0); $('#statDelayedSub').textContent=`${s.delayed[0]?.delay??0} concursos sem sair`; renderRanks('#hotNumbers',s.hot,false); renderRanks('#delayedNumbers',s.delayed,true); const max=Math.max(...s.ranks.map(r=>r.frequency),1); $('#statsTable').innerHTML=s.ranks.map(r=>`<tr><td class="table-num">${pad(r.number)}</td><td>${r.frequency}</td><td>${r.pct.toFixed(1)}%</td><td>${r.delay}</td><td><div class="bar-inline"><div class="bar-mini"><span style="width:${(r.frequency/max)*100}%"></span></div></div></td></tr>`).join(''); }
function renderRanks(sel,items,delay){ const max=Math.max(...items.map(x=>delay?x.delay:x.frequency),1); $(sel).innerHTML=items.map(x=>`<div class="rank-row"><div class="rank-num">${pad(x.number)}</div><div class="rank-track"><div class="rank-fill" style="width:${((delay?x.delay:x.frequency)/max)*100}%"></div></div><div class="rank-meta">${delay?`${x.delay} atraso`:`${x.frequency} vezes`}</div></div>`).join(''); }

function getGames(){ try{return JSON.parse(localStorage.getItem(storageKey())||'[]')}catch{return[]} }
function saveGames(games){ localStorage.setItem(storageKey(),JSON.stringify(games)); renderGames(); }
function addGames(numbersList,source='manual'){ const current=getGames(); const now=Date.now(); numbersList.forEach((numbers,i)=>current.unshift({id:`${now}-${i}-${Math.random().toString(36).slice(2,7)}`,numbers:[...new Set(numbers.map(Number))].sort((a,b)=>a-b),source,createdAt:new Date().toISOString()})); saveGames(current); }
function renderGames(){ const games=getGames(); $('#gamesEmpty').classList.toggle('hidden',games.length>0); $('#gamesList').innerHTML=games.map(g=>{ const hitSet=new Set(); let result=''; if(state.latest){ const drawSet=new Set(state.latest.numbers); const hits=g.numbers.filter(n=>drawSet.has(n)); hits.forEach(n=>hitSet.add(n)); if(state.latest.secondNumbers?.length){ const secondSet=new Set(state.latest.secondNumbers); const hits2=g.numbers.filter(n=>secondSet.has(n)); result=`<span class="hit-badge">1º: ${hits.length} • 2º: ${hits2.length}</span>`; } else result=`<span class="hit-badge">${hits.length} acertos</span>`; } return `<article class="game-card card"><div><div class="game-meta">${state.lottery.name} • ${g.source==='photo'?'Lido por foto':g.source==='generator'?'Gerado no sistema':'Jogo salvo'}</div><div class="balls">${ballsHtml(g.numbers,hitSet)}</div></div><div class="game-actions">${result}<button class="text-btn danger" data-delete-game="${g.id}">Excluir</button></div></article>`;}).join(''); }

function parseNumbers(text){ const cfg=state.lottery; return [...new Set((text.match(/\b\d{1,2}\b/g)||[]).map(Number).filter(n=>n>=cfg.min&&n<=cfg.max))]; }
function parseGamesFromOCR(text){ const cfg=state.lottery; const candidates=[]; for(const line of text.split(/\n+/)){ const nums=parseNumbers(line); if(nums.length>=cfg.pickMin&&nums.length<=cfg.pickMax) candidates.push(nums); else if(nums.length>cfg.pickMax){ for(let i=0;i+cfg.defaultPick<=nums.length;i+=cfg.defaultPick)candidates.push(nums.slice(i,i+cfg.defaultPick)); } }
  if(!candidates.length){ const all=parseNumbers(text); for(let i=0;i+cfg.defaultPick<=all.length;i+=cfg.defaultPick)candidates.push(all.slice(i,i+cfg.defaultPick)); }
  const seen=new Set(); return candidates.filter(g=>{ const key=[...g].sort((a,b)=>a-b).join('-'); if(seen.has(key))return false; seen.add(key); return true; }); }
async function scanFiles(files){ if(!files.length)return; if(!window.Tesseract){ showStatus('O leitor de fotos ainda está carregando. Tente novamente em alguns segundos.','error'); return; } state.scanned=[]; $('#scanResults').innerHTML=''; $('#scanProgress').classList.remove('hidden'); let done=0; for(const file of files){ $('#scanProgressText').textContent=`Lendo foto ${done+1} de ${files.length}…`; try{ const {data:{text}}=await Tesseract.recognize(file,'por+eng',{logger:m=>{ if(m.status==='recognizing text') $('#scanProgressText').textContent=`Foto ${done+1}/${files.length} • ${Math.round(m.progress*100)}%`; }}); const games=parseGamesFromOCR(text); games.forEach(nums=>state.scanned.push({numbers:nums,file:file.name})); }catch(e){ showStatus(`Não consegui ler ${file.name}. Você pode tentar outra foto ou digitar manualmente.`,'error'); } done++; }
  $('#scanProgress').classList.add('hidden'); renderScanned(); }
function renderScanned(){ $('#scanCount').textContent=state.scanned.length; $('#saveScanned').classList.toggle('hidden',!state.scanned.length); if(!state.scanned.length){$('#scanResults').innerHTML='<p class="muted">Nenhum jogo completo foi identificado. Tente foto mais próxima e reta.</p>';return;} $('#scanResults').innerHTML=state.scanned.map((g,i)=>`<div class="scan-item"><b>Jogo ${i+1}</b><small class="muted"> • ${g.file}</small><textarea data-scan-index="${i}" rows="2">${g.numbers.map(pad).join(' ')}</textarea></div>`).join(''); }

function randomSample(pool,count,weights){ const available=[...pool],out=[]; while(out.length<count&&available.length){ let idx;if(weights){ const ws=available.map(n=>Math.max(.01,weights[n]||.01)); const total=ws.reduce((a,b)=>a+b,0); let r=Math.random()*total; idx=0; while(r>ws[idx]&&idx<ws.length-1){r-=ws[idx];idx++;} } else idx=Math.floor(Math.random()*available.length); out.push(available.splice(idx,1)[0]); } return out.sort((a,b)=>a-b); }
function generateGames(){ const cfg=state.lottery; const amount=Math.max(1,Math.min(500,Number($('#genAmount').value)||10)); const pick=Math.max(cfg.pickMin,Math.min(cfg.pickMax,Number($('#genPick').value)||cfg.defaultPick)); const strategy=$('#genStrategy').value; const pool=[]; for(let n=cfg.min;n<=cfg.max;n++)pool.push(n); let weights=null; if(state.stats&&strategy!=='random'){ weights={}; const byNum=Object.fromEntries(state.stats.ranks.map(r=>[r.number,r])); pool.forEach(n=>{ const r=byNum[n]; if(strategy==='hot') weights[n]=1+(r?.pct||0)/100; else if(strategy==='cold') weights[n]=1+(r?.delay||0)/Math.max(1,state.limit); else weights[n]=1; }); }
  const unique=new Map(); let tries=0; while(unique.size<amount&&tries<amount*30){ let g=randomSample(pool,pick,weights); if(strategy==='balanced'&&cfg.min>=1&&pick>=5){ const odd=g.filter(n=>n%2).length; if(Math.abs(odd-pick/2)>Math.max(2,pick*.25)){tries++;continue;} } unique.set(g.join('-'),g); tries++; }
  state.generated=[...unique.values()]; renderGenerated(); }
function renderGenerated(){ $('#saveGenerated').classList.toggle('hidden',!state.generated.length); $('#generatedList').innerHTML=state.generated.length?state.generated.map((g,i)=>`<div class="generated-row"><span>#${i+1}</span><div class="balls">${ballsHtml(g)}</div></div>`).join(''):'<p class="muted">Nenhuma combinação gerada.</p>'; }

function switchView(view){ $$('.view').forEach(v=>v.classList.toggle('active',v.id===`view-${view}`)); $$('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.view===view)); $('#sidebar').classList.remove('open'); window.scrollTo({top:0,behavior:'smooth'}); }
function bindEvents(){
  $('#lotteryPicker').addEventListener('change',e=>selectLottery(e.target.value)); $('#refreshBtn').addEventListener('click',()=>{ if(state.lottery) selectLottery(state.lottery.slug); }); $('#menuBtn').addEventListener('click',()=>$('#sidebar').classList.toggle('open'));
  $$('.nav-item').forEach(b=>b.addEventListener('click',()=>switchView(b.dataset.view))); $$('[data-go]').forEach(b=>b.addEventListener('click',()=>switchView(b.dataset.go)));
  $$('#historyWindow button').forEach(b=>b.addEventListener('click',()=>{ $$('#historyWindow button').forEach(x=>x.classList.remove('active'));b.classList.add('active');loadHistory(b.dataset.limit); }));
  $('#addManualGame').addEventListener('click',()=>$('#manualDialog').showModal()); $('#saveManual').addEventListener('click',()=>{ const nums=parseNumbers($('#manualNumbers').value); if(nums.length<state.lottery.pickMin||nums.length>state.lottery.pickMax){showStatus(`Esse jogo precisa ter entre ${state.lottery.pickMin} e ${state.lottery.pickMax} dezenas válidas.`,'error');return;} addGames([nums]); $('#manualNumbers').value=''; $('#manualDialog').close();showStatus('Jogo salvo com sucesso.'); });
  document.addEventListener('click',e=>{ const id=e.target.dataset?.deleteGame;if(id)saveGames(getGames().filter(g=>g.id!==id)); });
  $('#photoInput').addEventListener('change',e=>scanFiles([...e.target.files])); $('#saveScanned').addEventListener('click',()=>{ const games=$$('[data-scan-index]').map(t=>parseNumbers(t.value)).filter(g=>g.length>=state.lottery.pickMin&&g.length<=state.lottery.pickMax); if(!games.length){showStatus('Revise as dezenas: nenhum jogo válido para salvar.','error');return;} addGames(games,'photo');showStatus(`${games.length} jogo(s) salvo(s).`);switchView('games'); });
  $('#generateBtn').addEventListener('click',generateGames); $('#saveGenerated').addEventListener('click',()=>{ addGames(state.generated,'generator');showStatus(`${state.generated.length} jogo(s) gerado(s) foram salvos.`);switchView('games'); });
}
document.addEventListener('DOMContentLoaded',init);
