import { candidates, layer } from './candidats.mjs';

export const changes = {};
function set(id, note, ...layers) {
  changes['fr-'+id] = {note,layers};
}

// Shared onset and proportional pitch drift. Distribute the upper partial over
// two neighbouring harmonics instead of delaying a strong independent sine.
function oral(id, cutoff, low, high, gain, note) {
  const h = (n,g) => layer(138*n,g,16,126,35,0,0,-.035*n);
  set(id,note,layer(138,.53,16,126,35,2,-cutoff,-.035),
    h(low,low===2?.135:.24), h(high,gain), h(high-1,gain*.69));
}
oral('i',1390,2,18,.151,'Sommet partagé entre H17 et H18 pour atténuer le sifflet.');
oral('u',820,2,12,.146,'Zone renforcée plus basse, entre H11 et H12.');
oral('ou',320,2,6,.105,'Grave resserré avec un faible appui sur H5 et H6.');
oral('o',535,3,8,.125,'Ouverture sur H3 et remontée du second groupe à H7 et H8.');

function nasal(id,cutoff,low,high,gain,note) {
  set(id,note,layer(138,.49,14,154,35,2,-cutoff,-.035),
    layer(138*low,.23,14,148,35,0,0,-.035*low),
    layer(138*high,gain,16,143,36,0,0,-.035*high),
    layer(276,.195,28,136,39,1,-360,-.07));
}
nasal('in',1120,4,15,.158,'Médium clair, appui à 552 Hz et 2 070 Hz.');
nasal('un',705,5,10,.14,'Ouverture à 690 Hz, arrondi par une seconde zone plus basse.');

function stop(id,pre,cut,burst,tailCut,tail,note) {
  set(id,note,
    layer(120,.44,1,burst,6,4,cut,0,0,pre),
    layer(120,.15,2,1,tail,4,tailCut,0,0,pre+burst),
    ...(pre ? [layer(132,.36,5,pre-6,7,2,-260,.08)] : []));
}
stop('p',0,-490,3,-980,11,'Détente grave, souffle bref plus large.');
stop('t',0,3720,4,2240,16,'Pointe aiguë puis souffle moins aigu.');
stop('k',0,1210,7,-1670,22,'Détente médiane puis queue filtrée plus longue.');
stop('b',36,-560,3,-1000,7,'Voix grave puis détente labiale brève.');
stop('d',28,3390,4,1980,9,'Voix courte puis pointe aiguë.');
stop('g',32,1170,6,-1590,13,'Voix puis détente médiane prolongée.');

export const v3 = {...candidates,...changes};
