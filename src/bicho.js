export const BICHO_GROUPS = [
  [1,'Avestruz','🦩',[1,2,3,4]],[2,'Águia','🦅',[5,6,7,8]],[3,'Burro','🫏',[9,10,11,12]],[4,'Borboleta','🦋',[13,14,15,16]],[5,'Cachorro','🐕',[17,18,19,20]],
  [6,'Cabra','🐐',[21,22,23,24]],[7,'Carneiro','🐏',[25,26,27,28]],[8,'Camelo','🐪',[29,30,31,32]],[9,'Cobra','🐍',[33,34,35,36]],[10,'Coelho','🐇',[37,38,39,40]],
  [11,'Cavalo','🐎',[41,42,43,44]],[12,'Elefante','🐘',[45,46,47,48]],[13,'Galo','🐓',[49,50,51,52]],[14,'Gato','🐈',[53,54,55,56]],[15,'Jacaré','🐊',[57,58,59,60]],
  [16,'Leão','🦁',[61,62,63,64]],[17,'Macaco','🐒',[65,66,67,68]],[18,'Porco','🐖',[69,70,71,72]],[19,'Pavão','🦚',[73,74,75,76]],[20,'Peru','🦃',[77,78,79,80]],
  [21,'Touro','🐂',[81,82,83,84]],[22,'Tigre','🐅',[85,86,87,88]],[23,'Urso','🐻',[89,90,91,92]],[24,'Veado','🦌',[93,94,95,96]],[25,'Vaca','🐄',[97,98,99,0]]
].map(([group,animal,icon,nums])=>({group,animal,icon,nums}));

export function groupInfo(group){return BICHO_GROUPS.find(x=>x.group===Number(group))||null;}
export function groupFromMilhar(milhar){const d=Number(String(milhar).padStart(4,'0').slice(-2));return d===0?25:Math.ceil(d/4);}
export function endingFromMilhar(milhar){return Number(String(milhar).padStart(4,'0').slice(-2));}

export function htmlText(html=''){
  return String(html)
    .replace(/<script[\s\S]*?<\/script>/gi,' ')
    .replace(/<style[\s\S]*?<\/style>/gi,' ')
    .replace(/<[^>]+>/g,' ')
    .replace(/&nbsp;|&#160;/gi,' ')
    .replace(/&ordm;|&#186;/gi,'º').replace(/&deg;/gi,'º')
    .replace(/&aacute;/gi,'á').replace(/&Aacute;/g,'Á')
    .replace(/&eacute;/gi,'é').replace(/&Eacute;/g,'É')
    .replace(/&iacute;/gi,'í').replace(/&Iacute;/g,'Í')
    .replace(/&oacute;/gi,'ó').replace(/&Oacute;/g,'Ó')
    .replace(/&uacute;/gi,'ú').replace(/&Uacute;/g,'Ú')
    .replace(/&atilde;/gi,'ã').replace(/&Atilde;/g,'Ã')
    .replace(/&otilde;/gi,'õ').replace(/&Otilde;/g,'Õ')
    .replace(/&ccedil;/gi,'ç').replace(/&Ccedil;/g,'Ç')
    .replace(/&amp;/gi,'&').replace(/&#0*39;|&apos;/gi,"'").replace(/&quot;/gi,'"')
    .replace(/\s+/g,' ').trim();
}

const TYPE_TIME={PPT:'09:30',PTM:'11:30',PT:'14:30',PTV:'16:30',PTN:'18:30',COR:'21:30'};
function canonicalType(raw=''){
  const x=String(raw).toUpperCase();
  if(x.startsWith('COR'))return 'COR';
  return ['PPT','PTM','PT','PTV','PTN'].includes(x)?x:null;
}
function prizeFromMilhar(position,milhar){
  const group=groupFromMilhar(milhar),info=groupInfo(group);
  return {position:Number(position),milhar:String(milhar).padStart(4,'0'),group,animal:info?.animal||'',icon:info?.icon||'🐾',ending:endingFromMilhar(milhar)};
}

// Parser das páginas públicas /resultado/AAAA/MM/DD/ do oJogodoBicho.com.
// Procura cada bloco PPT/PTM/PT/PTV/PTN/COR e extrai os 5 primeiros prêmios.
export function parseDeuNoPosteArchiveHtml(html,dateISO){
  const text=htmlText(html),heads=[];
  const headRe=/\b(PPT|PTM|PTV|PTN|CORUJA(?:NHA)?|COR|PT)\b\s*(?:\((\d{1,2}:\d{2})\))?/gi;
  let m;
  while((m=headRe.exec(text))){
    const type=canonicalType(m[1]);
    if(type)heads.push({type,time:m[2]||TYPE_TIME[type],start:m.index,end:headRe.lastIndex});
  }
  const out=[];
  for(let i=0;i<heads.length;i++){
    const h=heads[i],block=text.slice(h.end,heads[i+1]?.start??text.length);
    // Um bloco de resultado válido contém cabeçalho da tabela e pelo menos os prêmios 1º..5º.
    if(!/Pr[eê]mio/i.test(block)||!/Milhar/i.test(block))continue;
    const prizes=[];
    const rowRe=/\b([1-5])\s*[º°o]?\s+(\d{4})\b/g;
    let r;
    while((r=rowRe.exec(block))){
      const pos=Number(r[1]);
      if(!prizes.some(x=>x.position===pos))prizes.push(prizeFromMilhar(pos,r[2]));
      if(prizes.length===5)break;
    }
    prizes.sort((a,b)=>a.position-b.position);
    if(prizes.length===5)out.push({date:dateISO,time:h.time,type:h.type,bank:'PT-Rio',source:'Deu no Poste',prizes});
  }
  return dedupeExtractions(out);
}

// Fallback para a tabela resumida do próprio Deu no Poste quando o arquivo do dia ainda não foi consolidado.
export function parseDeuNoPosteSummaryHtml(html,dateISO){
  const text=htmlText(html),out=[];
  const rowRe=/(\d{1,2})\/(\d{1,2})\s+(PPT|PTM|PTV|PTN|COR|PT)\s+(\d{4})\s+(\d{4})\s+(\d{4})\s+(\d{4})\s+(\d{4})/gi;
  let m;
  while((m=rowRe.exec(text))){
    const type=canonicalType(m[3]); if(!type)continue;
    const prizes=[1,2,3,4,5].map((pos,i)=>prizeFromMilhar(pos,m[4+i]));
    out.push({date:dateISO,time:TYPE_TIME[type],type,bank:'PT-Rio',source:'Deu no Poste',prizes});
  }
  return dedupeExtractions(out);
}

export function dedupeExtractions(items=[]){
  const map=new Map();
  for(const x of items){
    if(!x?.date||!x?.time||!x?.prizes?.length)continue;
    const key=`${x.date}|${x.type||x.time}`;
    if(!map.has(key)||x.prizes.length>map.get(key).prizes.length)map.set(key,x);
  }
  return [...map.values()].sort((a,b)=>`${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`));
}

export function analyzeBichoHistory(extractions=[]){
  const xs=dedupeExtractions(extractions), total=xs.length;
  const first=new Map(BICHO_GROUPS.map(g=>[g.group,0])), all=new Map(BICHO_GROUPS.map(g=>[g.group,0])), dozens=new Map(Array.from({length:100},(_,i)=>[i,0]));
  for(const x of xs){
    if(x.prizes[0])first.set(x.prizes[0].group,(first.get(x.prizes[0].group)||0)+1);
    for(const p of x.prizes){all.set(p.group,(all.get(p.group)||0)+1);dozens.set(p.ending,(dozens.get(p.ending)||0)+1);}
  }
  const rows=BICHO_GROUPS.map(g=>{
    const delayFirst=xs.findIndex(x=>x.prizes[0]?.group===g.group),delayAny=xs.findIndex(x=>x.prizes.some(p=>p.group===g.group));
    return {...g,first:first.get(g.group)||0,all:all.get(g.group)||0,firstPct:total?((first.get(g.group)||0)/total)*100:0,allPct:total?((all.get(g.group)||0)/(total*5))*100:0,delayFirst:delayFirst<0?total:delayFirst,delayAny:delayAny<0?total:delayAny};
  });
  const top=(key,n=10)=>[...rows].sort((a,b)=>b[key]-a[key]||a.group-b.group).slice(0,n);
  const delayed=(key,n=10)=>[...rows].sort((a,b)=>b[key]-a[key]||a.group-b.group).slice(0,n);
  const topDozens=[...dozens.entries()].map(([ending,count])=>({ending,count,pct:total?count/(total*5)*100:0,group:ending===0?25:Math.ceil(ending/4)})).sort((a,b)=>b.count-a.count||a.ending-b.ending).slice(0,15);
  return {extractions:total,prizes:total*5,hotFirst:top('first'),hotAll:top('all'),delayedFirst:delayed('delayFirst'),delayedAny:delayed('delayAny'),topDozens,rows};
}
