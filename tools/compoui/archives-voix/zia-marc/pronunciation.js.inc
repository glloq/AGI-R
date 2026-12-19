const irregularFrench=Object.assign(Object.create(null),{
 su:'s u',si:'s i',sous:'s ou',sot:'s o',sort:'s or r',sait:'s ai',ses:'s e',ceux:'s eu',sœur:'s oeu r',soeur:'s oeu r',
 matin:'m a t in',rentre:'r an t r',rentrer:'r an t r e',vent:'v an',vin:'v in',vont:'v on',brin:'b r in',brun:'b r un',bain:'b in',banc:'b an',bon:'b on',
 femme:'f a m',femmes:'f a m',monsieur:'m schwa s j eu',messieurs:'m e s j eu',madame:'m a d a m',
 oignon:'o gn on',oignons:'o gn on',second:'s schwa g on',seconde:'s schwa g on d',seconds:'s schwa g on',secondes:'s schwa g on d',
 fille:'f i j',filles:'f i j',ville:'v i l',villes:'v i l',mille:'m i l',milles:'m i l',
 gentil:'zh an t i',gentille:'zh an t i j',outil:'ou t i',outils:'ou t i',fusil:'f u z i',
 accueil:'a k oeu j',cueillir:'k oeu j i r',aiguille:'e g hui i j',
 août:'ou t',faon:'f an',paon:'p an',taon:'t an',moelle:'m w a l',poêle:'p w a l',
 oeil:'oeu j','œil':'oeu j',yeux:'j eu',oeuf:'oeu f','œuf':'oeu f',oeufs:'eu','œufs':'eu',boeuf:'b oeu f','bœuf':'b oeu f',boeufs:'b eu','bœufs':'b eu',
 ouest:'w ai s t',nord:'n or r',sud:'s u d',robotique:'r o b o t i k',
 onze:'on z',douze:'d ou z',treize:'t r ai z',quatorze:'k a t or r z',quinze:'k in z',seize:'s ai z',
 vingt:'v in',trente:'t r an t',quarante:'k a r an t',cinquante:'s in k an t',soixante:'s w a s an t',
 amis:'a m i',images:'i m a zh',étages:'e t a zh',heures:'oeu r',heure:'oeu r',
 héros:'e r o',haricots:'a r i k o',hiboux:'i b ou',poules:'p ou l',poule:'p ou l',
 gagne:'g a gn',exact:'ai g z a k t',
 rapide:'r a p i d',efficace:'e f i k a s',électrique:'e l ai k t r i k',électriques:'e l ai k t r i k',
 garde:'g a r d',veux:'v eu',vingtième:'v in t j ai m',nordest:'n or r ai s t',
});
const tioLexical=Object.assign(Object.create(null),{
 activation:'a k t i v a s j on',attention:'a t an s j on',fonction:'f on k s j on',
 station:'s t a s j on',transition:'t r an z i s j on',interaction:'in t ai r a k s j on',
 question:'k ai s t j on',gestion:'zh ai s t j on',suggestion:'s u g zh ai s t j on',
 bastion:'b a s t j on',mixtion:'m i k s t j on',étions:'e t j on',
});
function pronounceTion(word,previous){
 if(!/tions?$/.test(word))return null;
 const conjugation=word.endsWith('tions')&&['nous'].includes(previous);
 if(conjugation&&word==='portions')return ['p or r t j on',false];
 const lex=word==='étions'?word:word.replace(/s$/,'');
 if(Object.hasOwn(tioLexical,lex))return [tioLexical[lex],false];
 const stem=word.replace(/tions?$/,'');
 if(!stem)return null;
 // French noun suffix normally /sjɔ̃/. Preserve the T after S/X
 // and in a conservative verb context; mark the guessed stem for review.
 const stemPhones=guessed(stem,true);
 return [[...stemPhones,(conjugation||/[sx]$/.test(stem))?'t':'s','j','on'].join(' '),true];
}
const numberWords = ['zéro','un','deux','trois','quatre','cinq','six','sept','huit','neuf','dix','onze','douze','treize','quatorze','quinze','seize'];
const numberTens=['','','vingt','trente','quarante','cinquante','soixante'];
function expandFrenchNumber(token,legacy){
 const n=Number(token);
 if(legacy||token.length>2||token.length>1&&token.startsWith('0'))return [...token].map(c=>numberWords[Number(c)]);
 if(n<=16)return [numberWords[n]];
 if(n<20)return ['dix',numberWords[n-10]];
 if(n>=80)return ['quatre','vingt',...(n===80?[]:expandFrenchNumber(String(n-80),false))];
 if(n>=70)return ['soixante',...(n===71?['et']:[]),...expandFrenchNumber(String(n-60),false)];
 return [numberTens[Math.floor(n/10)],...(n%10===1?['et']:[]),...(n%10?[numberWords[n%10]]:[])];
}
const nounAfterNumeral=new Set(('alarme alarmes ami amis appareil appareils ampoule ampoules '+
 'bouton boutons cable câbles fils porte portes salle salles étage étages heure heures '+
 'indice indices image images clé clés seconde secondes minute minutes volt volts pièce pièces '+
 'engin engins robot robots élève élèves hibou hiboux héros haricot haricots personnes jours mètres années ans '+
 'points cubes niveaux lumières verrous secondes messages mots fois chambres tables enfants '+
 'cents mille million millions euros').split(' '));
const plusPositiveVerbs=new Set('veux veut veulent voulons voulez aimerais aimerait préfère préférerais souhaitez souhaite gagne gagnons mange mangez parle parlez avance avances avancez'.split(' '));
const numNounProximity=new Set(['numéro','porte','salle','étage','canal','niveau','case','piste','chapitre','code']);
const codaBlocked=new Set(['huit','huitième','onze','onzième','oui']);
const isFrenchWord=s=>typeof s==='string'&&/^\p{L}+$/u.test(s);
function contextualFrench(word,words,i){
 const prev=words[i-1]??'',next=words[i+1]??'',after=words[i+2]??'';
 const pause=!isFrenchWord(next);
 const liaisonVowel=(vowels.test(next)||muteH.has(next))&&!codaBlocked.has(next);
 if(word==='plus'){
  const recent=[];
  for(let j=i-1;j>=0&&i-j<=6&&isFrenchWord(words[j]);j--)recent.push(words[j]);
  const negative=recent.includes('ne')||recent.includes('n')||prev==='non';
  if(numberWords.includes(prev)&&numberWords.includes(next))return ['p l u s',false];
  if(prev==='un'&&!negative)return ['p l u s',false];
  if(prev==='non'||prev==='ni'||prev==='en'&&words[i-2]==='plus')return ['p l u',false];
  if(liaisonVowel && next!=='et')return ['p l u z',false];
  if(negative)return ['p l u',false];
  if(pause)return [plusPositiveVerbs.has(prev)?'p l u s':'p l u',!plusPositiveVerbs.has(prev)||recent.includes('en')];
  return ['p l u', next==='de'&&!(numberWords.includes(after)||/^[0-9]+$/.test(after))];
 }
 if(word==='six'||word==='dix'){
  const prefix=word==='six'?'s i':'d i';
  if(word==='dix'&&['sept','huit','neuf'].includes(next))return [prefix+(next==='sept'?'':' z'),false];
  const beforeOrdinal=numNounProximity.has(prev);
  if(pause||beforeOrdinal)return [prefix+' s',false];
  if(nounAfterNumeral.has(next))return [prefix+(liaisonVowel?' z':''),false];
  if(['et','ou','puis','sur','est','au','à'].includes(next))return [prefix+' s',false];
  // Determiner is the common reading before an unknown noun, but show the doubt.
  return [prefix+(liaisonVowel?' z':''),true];
 }
 if(word==='est'){
  if(prev==='l'&&(!words[i-2]||['à','de','vers','dans','par','pour'].includes(words[i-2])||['du','des'].includes(next))||['nord','sud','vers','côté'].includes(prev))return ['ai s t',false];
  if(liaisonVowel&&['ici','ouvert','ouverte','allumé','allumée','en','à','encore','arrivé','arrivée'].includes(next))return ['ai t',false];
  return ['ai',false];
 }
 if(word==='fils'){
  if(['électrique','électriques','métallique','métalliques','dénudés','rouges','bleus','de cuivre'].includes(next)||
    next==='de'&&['cuivre','fer','nylon','pêche','soie','laine'].includes(after))return ['f i l',false];
  if(['mon','ton','son','notre','votre','leur'].includes(prev))return ['f i s',false];
  return ['f i s',true];
 }
 if(word==='couvent'){
  if(['elles','poules','oiseaux','cigognes'].includes(prev))return ['k ou v',false];
  if(['le','un','du','au','ce','mon'].includes(prev))return ['k ou v an',false];
  return ['k ou v an',true];
 }
 return Object.hasOwn(irregularFrench,word)?[irregularFrench[word],false]:null;
}
