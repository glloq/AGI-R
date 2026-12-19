const SPEECH_SLOT_LIMIT=64;
const contexts=Object.freeze({
 'fin-groupe':it=>it.clauseEnd&&!it.post,
 'avant-occlusive':it=>stops.has(it.post),
 'entre-voyelles':it=>vowelCodes.has(it.pre)&&vowelCodes.has(it.post),
});
const firstContextCandidates=Object.freeze([
 {id:'an-fin',base:'an',context:'fin-groupe',label:'AN · « Ça dépend »',phrase:'Ça dépend.',phones:'s a | d e p an .',tailNas:1.14,f2:1.02},
 {id:'in-fin',base:'in',context:'fin-groupe',label:'IN · « C’est loin »',phrase:'C’est loin.',phones:'s ai | l w in .',tailNas:1.10,f2:.96},
 {id:'on-fin',base:'on',context:'fin-groupe',label:'ON · « C’est bon »',phrase:'C’est bon.',phones:'s ai | b on .',tailNas:1.16,f2:1.04},
 {id:'eu-occl',base:'eu',context:'avant-occlusive',label:'EU · « Mode neutre »',phrase:'Mode neutre.',phones:'m o d | n eu t r .',samplePhones:'n eu t .',tailNas:1,f1:.94,f2:1},
 {id:'r-entre-voyelles',base:'r',context:'entre-voyelles',label:'R · « Une erreur »',phrase:'Une erreur.',phones:'u n | e r oeu r .',samplePhones:'a r a .',tailNas:1,f2:1,rBreath:.68},
]);
function registerSpeechVariants(canonical,variants){
 const bases=new Set(canonical), ids=new Set(bases), contextsSeen=new Set();
 if(bases.size!==36||canonical.length!==36)throw Error('Le banc attend 36 identifiants de base distincts.');
 if(ids.size+variants.length>SPEECH_SLOT_LIMIT)throw Error('Banc limité à 64 sons au total.');
 const result=new Map();
 for(const x of variants){
  if(typeof x.id!=='string'||!/^[a-z][a-z0-9-]{1,39}$/.test(x.id)||!bases.has(x.base)||ids.has(x.id)||!Object.hasOwn(contexts,x.context))
   throw Error('Variante de phonème invalide : '+x.id);
  const localKey=x.base+':'+x.context;
  if(contextsSeen.has(localKey))throw Error('Contexte automatique déjà occupé : '+localKey);
  if((x.f1!==undefined&&(!Number.isFinite(x.f1)||x.f1<.88||x.f1>1.12))||!Number.isFinite(x.tailNas)||x.tailNas<.65||x.tailNas>1.3||!Number.isFinite(x.f2)||x.f2<.88||x.f2>1.12)
   throw Error('Réglage hors plage : '+x.id);
  if(x.rBreath!==undefined&&(x.base!=='r'||x.context!=='entre-voyelles'||!Number.isFinite(x.rBreath)||x.rBreath<.45||x.rBreath>1))
   throw Error('Souffle de R hors plage ou hors contexte : '+x.id);
  ids.add(x.id);contextsSeen.add(localKey);
  const entry=Object.freeze({...x});
  result.set(x.base,Object.freeze([...(result.get(x.base)??[]),entry]));
 }
 return Object.freeze({size:ids.size,pick:it=>result.get(it.p)?.find(x=>contexts[x.context](it))});
}
