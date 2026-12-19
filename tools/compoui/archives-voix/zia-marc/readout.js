const readLetters={
 A:'a',B:'b e',C:'s e',D:'d e',E:'schwa',F:'ai f',G:'zh e',H:'a ch',I:'i',J:'zh i',K:'k a',L:'ai l',
 M:'ai m',N:'ai n',O:'o',P:'p e',Q:'k u',R:'ai r',S:'ai s',T:'t e',U:'u',V:'v e',W:'d ou b l schwa v e',X:'i k s',Y:'i g r ai k',Z:'z ai d'
};
const readDigits=['z e r o','un','d eu','t r w a','k a t r','s in k','s i s','s ai t','hui i t','n oeu f'];
const unitNames={
 V:'volt',mV:'millivolt',A:'ampère',mA:'milliampère',W:'watt',kW:'kilowatt',kWh:'kilowattheure',
 Hz:'hertz',kHz:'kilohertz',MHz:'mégahertz',ms:'milliseconde',s:'seconde',min:'minute',h:'heure',
 mm:'millimètre',cm:'centimètre',m:'mètre',km:'kilomètre',kg:'kilogramme',g:'gramme',L:'litre',
 '°C':'degré celsius','°':'degré','%':'pour cent','km/h':'kilomètre par heure','m/s':'mètre par seconde',
 fps:'image par seconde',FPS:'image par seconde',trmin:'tour par minute','tr/min':'tour par minute'
};
const readFixed=Object.assign(Object.create(null),{
 virgule:'v i r g u l',moins:'m w in',cent:'s an',mille:'m i l',million:'m i l j on',volt:'v o l t',ampère:'an p ai r',
 millivolt:'m i l i v o l t',milliampère:'m i l i an p ai r',watt:'w a t',kilowatt:'k i l o w a t',
 kilowattheure:'k i l o w a t oeu r',hertz:'ai r t s',kilohertz:'k i l o ai r t s',mégahertz:'m e g a ai r t s',
 milliseconde:'m i l i s schwa g on d',seconde:'s schwa g on d',minute:'m i n u t',heure:'oeu r',point:'p w in',version:'v ai r s j on',badge:'b a d zh',référence:'r e f e r an s',identifiant:'i d an t i f j an',
 millimètre:'m i l i m ai t r',centimètre:'s an t i m ai t r',mètre:'m ai t r',kilomètre:'k i l o m ai t r',
 kilogramme:'k i l o g r a m',gramme:'g r a m',litre:'l i t r',degré:'d schwa g r e',celsius:'s ai l s j u s',
 image:'i m a zh',tour:'t ou r',terminal:'t ai r m i n a l',tension:'t an s j on',zone:'z o n',accès:'a k s ai',
 électrique:'e l ai k t r i k',niveau:'n i v o',code:'k or d',sas:'s a s',lecteur:'l ai k t oeu r',
});
const gameSigles={USB:'U S B',BIOS:'b i o s',LED:'l ai d',FPS:'F P S',IA:'I A',HDMI:'H D M I',RAM:'r a m',PC:'P C'};
const codeLabels=new Set(['code','pin','identifiant','badge','référence','série']);
const codePattern=/^(?:[A-Z]{1,3}[-_]?)?\d+(?:(?:[-_.]?[A-Z]{1,3})(?:[-_]?\d+)?|[-_.]\d+)*$/;
function readCardinal(id){
 if(/^0\d/.test(id)||id.length>6)return [...id].map(d=>'@'+d);
 const n=Number(id);
 if(n<100)return expandFrenchNumber(String(n),false);
 if(n<1000){
  const hundreds=Math.floor(n/100);
  return [...(hundreds===1?[]:readCardinal(String(hundreds))),'cent',...(n%100?readCardinal(String(n%100)):[])];
 }
 const k=Math.floor(n/1000);
 return [...(k===1?[]:readCardinal(String(k))),'mille',...(n%1000?readCardinal(String(n%1000)):[])];
}
function readMeasureNumber(n){
 const neg=/^[-−]/.test(n),pos=/^\+/.test(n);
 const [whole,fraction]=n.replace(/^[-−+]/,'').split(/[,.]/);
 return [...(neg?['moins']:pos?['@plus']:[]),...readCardinal(whole),...(fraction?['virgule',...[...fraction].map(d=>'@'+d)]:[])];
}
function gameLexemes(value){
 const unitsPattern=Object.keys(unitNames).sort((a,b)=>b.length-a.length).join('|').replace(/\//g,'\\/');
 const number='[+−-]?[0-9]+(?:[,.][0-9]+)?';
 // Match labeled identifiers before possible units, preserving leading zeros.
 const re=new RegExp('(?:[Cc]ode|PIN|[Ii]dentifiant|[Bb]adge|[Rr]éférence|[Ss]érie)\\s*:?\\s+(?:[A-Za-z]{1,3}[-_]?)?[0-9]+(?:(?:[-_.]?[A-Za-z]{1,3})(?:[-_]?[0-9]+)?|[-_.][0-9]+)*(?![\\p{L}\\d])'
  +'|(?:[01]?[0-9]|2[0-3])(?::|\\s*h\\s*)[0-5][0-9](?![0-9])(?:\\s*min\\b)?'
  +'|'+number+'[\\p{Zs}]*(?:'+unitsPattern+')(?![\\p{L}\\d])'
  +'|[Vv]ersion[\\p{Zs}]+[0-9]+(?:\\.[0-9]+)+|AGI[-‑–]R|[A-Z]{1,3}[-_][0-9]+(?![\\p{L}\\d])|'+number+'|\\p{L}+|[.!?,;:\\n…]|[^\\s\'’\\-–—]','gu');
 const source=value.normalize('NFC');const out=[];
 for(const raw of source.match(re)??[]){
  const version=raw.match(/^[Vv]ersion[\p{Zs}]+([0-9]+(?:\.[0-9]+)+)$/u);
  if(version){out.push('version',...[...version[1]].map(c=>c==='.'?'point':'@'+c));continue;}
  const labeled=raw.match(/^([\p{L}]+)\s*:?\s+([^\s]+)$/u);
  const label=labeled?.[1].toLowerCase();
  const body=labeled?.[2].toUpperCase();
  if(label&&codeLabels.has(label)&&body&&codePattern.test(body)){
   out.push(label==='pin'?'@sigle-PIN':label,...[...body].filter(c=>/[A-Z0-9]/.test(c)).map(c=>'@'+c));continue;
  }
  if(/^[A-Z]{1,3}[-_][0-9]+$/.test(raw)){
   out.push(...[...raw].filter(c=>/[A-Z0-9]/.test(c)).map(c=>'@'+c));continue;
  }
  const time=raw.match(/^([0-9]{1,2})(?::|\s*h\s*)([0-5][0-9])(?:\s*min)?$/);
  if(time){
   const h=Number(time[1]),m=Number(time[2]);
   out.push(...(h===0?['minuit']:h===12?['midi']:[...readCardinal(String(h)),'heure']));
   if(m)out.push(...readCardinal(String(m)));continue;
  }
  const measure=raw.match(/^([+−-]?[0-9]+(?:[,.][0-9]+)?)[\p{Zs}]*(\S+(?:\s*\S+)?)$/u);
  if(measure&&Object.hasOwn(unitNames,measure[2])){
   out.push(...readMeasureNumber(measure[1]),...unitNames[measure[2]].split(' '));continue;
  }
  if(/^[+−-]?[0-9]+(?:[,.][0-9]+)?$/.test(raw)){
   const index=out.at(-1);
   if(/^(?:porte|salle|niveau|canal|étage)$/.test(index??'')&&/^0\d/.test(raw))out.push(...[...raw].map(c=>'@'+c));
   else if(/^[0-9]{1,2}$/.test(raw)&&!/^0\d/.test(raw))out.push(...expandFrenchNumber(raw,false));
   else out.push(...readMeasureNumber(raw));
   continue;
  }
  if(/^AGI[-‑–]R$/.test(raw)){out.push('agir');continue;}
  if(Object.hasOwn(gameSigles,raw)){out.push('@sigle-'+raw);continue;}
  out.push(raw.toLocaleLowerCase('fr-FR'));
 }
 return out;
}
function readPhoneToken(w){
 if(Object.hasOwn(readFixed,w))return readFixed[w];
 if(/^@[0-9]$/.test(w))return readDigits[Number(w[1])];
 if(/^@[A-Z]$/.test(w))return readLetters[w[1]];
 if(w==='@plus')return 'p l u s';
 if(w==='minuit')return 'm i n hui i';
 if(w==='midi')return 'm i d i';
 if(w==='agir')return 'a zh i r';
 if(w==='@sigle-PIN')return 'p i n';
 if(w.startsWith('@sigle-')&&Object.hasOwn(gameSigles,w.slice(7))){
  return gameSigles[w.slice(7)].split(' ').map(c=>readLetters[c]??c).join(' ');
 }
 return null;
}

function readoutPreview(tokens){
 return tokens.map(t=>/^@[0-9]$/.test(t)?numberWords[Number(t[1])]:t==='@plus'?'plus':t.startsWith('@sigle-')?t.slice(7):/^@[A-Z]$/.test(t)?t[1]:t).join(' ').replace(/ +([.!?,;:…])/g,'$1');
}
