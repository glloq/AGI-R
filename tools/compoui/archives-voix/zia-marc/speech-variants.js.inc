const SPEECH_SLOT_LIMIT=64;
const contexts=Object.freeze({
 'fin-groupe':it=>it.clauseEnd&&!it.post,
 'avant-occlusive':it=>stops.has(it.post),
 'avant-voyelle':it=>vowelCodes.has(it.post),
 'entre-voyelles':it=>vowelCodes.has(it.pre)&&vowelCodes.has(it.post),
});
const firstContextCandidates=Object.freeze([
 {id:'an-fin',base:'an',context:'fin-groupe',label:'AN · « Ça dépend »',phrase:'Ça dépend.',phones:'s a | d e p an .',tailNas:1.14,f2:1.02},
 {id:'in-fin',base:'in',context:'fin-groupe',label:'IN · « C’est loin »',phrase:'C’est loin.',phones:'s ai | l w in .',tailNas:1.10,f2:.96},
 {id:'on-fin',base:'on',context:'fin-groupe',label:'ON · « C’est bon »',phrase:'C’est bon.',phones:'s ai | b on .',tailNas:1.16,f2:1.04},
 {id:'eu-occl',base:'eu',context:'avant-occlusive',label:'EU · « Mode neutre »',phrase:'Mode neutre.',phones:'m o d | n eu t r .',samplePhones:'n eu t .',tailNas:1,f1:.94,f2:1},
 {id:'r-entre-voyelles',base:'r',context:'entre-voyelles',label:'R · « Une erreur »',phrase:'Une erreur.',phones:'u n | e r oeu r .',samplePhones:'a r a .',tailNas:1,f2:1,rBreath:.68},
 {id:'b-avant-voyelle',base:'b',context:'avant-voyelle',label:'B · « Baisse le levier »',phrase:'Baisse le levier.',phones:'b ai s | l schwa | l schwa v j e .',samplePhones:'b ai .',tailNas:1,f2:1,stopVoice:1.30},
 {id:'d-avant-voyelle',base:'d',context:'avant-voyelle',label:'D · « Deux portes »',phrase:'Deux portes.',phones:'d eu | p or r t .',samplePhones:'d eu .',tailNas:1,f2:1,stopVoice:1.30},
 {id:'g-avant-voyelle',base:'g',context:'avant-voyelle',label:'G · « Garde la lumière »',phrase:'Garde la lumière.',phones:'g a r d | l a | l u m j ai r .',samplePhones:'g a .',tailNas:1,f2:1,stopVoice:1.30},
 {id:'v-avant-voyelle',base:'v',context:'avant-voyelle',label:'V · « On va vite »',phrase:'On va vite.',phones:'on | v a | v i t .',samplePhones:'v ou .',contrastPhones:'f ou .',contrastLabel:'Fou (F)',tailNas:1,f2:1,fricAir:.80},
 {id:'zh-avant-voyelle',base:'zh',context:'avant-voyelle',label:'J · « Le jeu démarre »',phrase:'Le jeu démarre.',phones:'l schwa | zh eu | d e m a r .',samplePhones:'zh ou .',contrastPhones:'ch ou .',contrastLabel:'Chou (CH)',tailNas:1,f2:1,fricAir:.80},
]);
// Stronger acoustic candidates for the comparative preview, not production defaults.
const shortlist=Object.freeze(['an-fin','eu-occl','r-entre-voyelles','b-avant-voyelle','d-avant-voyelle',
 'g-avant-voyelle','v-avant-voyelle','zh-avant-voyelle']);
const listeningLines=Object.freeze([
 ['Baisse la lampe. Elle descend.', 'b ai s | l a | l an p . ai l | d e s an .', ['an-fin','b-avant-voyelle','d-avant-voyelle']],
 ['Il y a deux portes au fond.', 'i l | j | a | d eu | p or r t | o | f on .', ['eu-occl','d-avant-voyelle']],
 ['Le jeton vert arrive.', 'l schwa | zh schwa t on | v ai r | a r i v .', ['zh-avant-voyelle','v-avant-voyelle','r-entre-voyelles']],
 ['Garde la porte ouverte.', 'g a r d | l a | p or r t | ou v ai r t .', ['g-avant-voyelle','v-avant-voyelle']],
 ['Déplace le bloc vers le banc.', 'd e p l a s | l schwa | b l or k | v ai r | l schwa | b an .', ['an-fin','b-avant-voyelle','d-avant-voyelle','v-avant-voyelle']],
 ['La lumière est éteinte.', 'l a | l u m j ai r | ai t | e t in t .', ['r-entre-voyelles']],
 ['J’ai gardé le jeu en mode neutre.', 'zh e | g a r d e | l schwa | zh eu | an | m o d | n eu t r .', ['zh-avant-voyelle','g-avant-voyelle','d-avant-voyelle','eu-occl']],
 ['Au signal, vérifie le sas.', 'o | s i gn a l , v e r i f i | l schwa | s a s .', ['v-avant-voyelle','r-entre-voyelles']],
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
  if(x.stopVoice!==undefined&&(!natVoicedStops.has(x.base)||x.context!=='avant-voyelle'||!Number.isFinite(x.stopVoice)||x.stopVoice<1||x.stopVoice>1.5))
   throw Error('Voisement d’occlusive hors plage ou hors contexte : '+x.id);
  if(x.fricAir!==undefined&&(!natVoicedFric.has(x.base)||x.context!=='avant-voyelle'||!Number.isFinite(x.fricAir)||x.fricAir<.60||x.fricAir>1))
   throw Error('Souffle de fricative hors plage ou hors contexte : '+x.id);
  ids.add(x.id);contextsSeen.add(localKey);
  const entry=Object.freeze({...x});
  result.set(x.base,Object.freeze([...(result.get(x.base)??[]),entry]));
 }
 return Object.freeze({size:ids.size,pick:it=>result.get(it.p)?.find(x=>contexts[x.context](it))});
}
