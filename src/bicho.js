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
    .replace(/&ordm;|&#186;/gi,'º')
    .replace(/&deg;/gi,'º')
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

function parsePrizeBlock(block){
  const prizes=[];
  const re=/Pr[eê]mio\s*([1-5])\s*[º°o]?\s*Milhar\s*(\d{4})[\s\S]{0,180}?Grupo\s*(\d{1,2})/gi;
  let m;
  while((m=re.exec(block))){
    const position=Number(m[1]),milhar=String(m[2]).padStart(4,'0'),group=Number(m[3]),info=groupInfo(group)||groupInfo(groupFromMilhar(milhar));
    if(!prizes.some(x=>x.position===position))prizes.push({position,milhar,group:info?.group||group,animal:info?.animal||'',icon:info?.icon||'🐾',ending:endingFromMilhar(milhar)});
  }
  return prizes.sort((a,b)=>a.position-b.position);
}

export function parseBancasDfHtml(html,dateISO){
  const text=htmlText(html), heads=[];
  const re=/Resultado do Jogo do Bicho\s+Loterias\s+BR\s+LBR[\s\S]{0,180}?(\d{2}:\d{2})h/gi;
  let m;
  while((m=re.exec(text)))heads.push({time:m[1],start:m.index,end:re.lastIndex});
  const out=[];
  for(let i=0;i<heads.length;i++){
    const h=heads[i],block=text.slice(h.end,heads[i+1]?.start??text.length),prizes=parsePrizeBlock(block);
    if(prizes.length>=5)out.push({date:dateISO,time:h.time,bank:'LBR',source:'Bancas do Bicho',prizes:prizes.slice(0,5)});
  }
  return dedupeExtractions(out);
}

export function parseBichoCertoHtml(html,dateISO){
  const text=htmlText(html), heads=[];
  const re=/Resultado\s+LBR\s+(\d{2}:\d{2})/gi; let m;
  while((m=re.exec(text)))heads.push({time:m[1],start:m.index,end:re.lastIndex});
  const out=[];
  for(let i=0;i<heads.length;i++){
    const h=heads[i],block=text.slice(h.end,heads[i+1]?.start??text.length),prizes=[];
    const rr=/([1-5])º\s+(\d{4})\s+(\d{1,2})\s+([A-Za-zÀ-ÿ]+)/g; let r;
    while((r=rr.exec(block))){const info=groupInfo(Number(r[3]))||groupInfo(groupFromMilhar(r[2]));prizes.push({position:Number(r[1]),milhar:r[2],group:info.group,animal:info.animal,icon:info.icon,ending:endingFromMilhar(r[2])});}
    if(prizes.length>=5)out.push({date:dateISO,time:h.time,bank:'LBR',source:'Bicho Certo',prizes:prizes.slice(0,5)});
  }
  return dedupeExtractions(out);
}

export function dedupeExtractions(items=[]){
  const map=new Map();
  for(const x of items){if(!x?.date||!x?.time||!x?.prizes?.length)continue;const key=`${x.date}|${x.time}`;if(!map.has(key)||x.prizes.length>map.get(key).prizes.length)map.set(key,x);}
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
