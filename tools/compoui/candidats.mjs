// One layer = offset in ms and a native recipe. Slide is in units of 500 Hz/s.
export function layer(hz, gain, attack, hold, tail, shape = 0, filter = 0, slide = 0, noise = 0, offset = 0) {
  return [offset, [gain, 0, hz, attack/1000, hold/1000, tail/1000, shape, 1, slide,
    0, 0, 0, 0, noise, 0, 0, 0, 1, 0, 0, filter]];
}
export const candidates = {};
function add(id, note, ...layers) {
  candidates['fr-' + id] = { note, layers };
}

// Reinforce selected harmonics of the saw. No resonator or extra filter stage.
function vowel(id, cutoff, low, high, strength, note, nose = 0) {
  const hold = nose ? 152 : 134;
  const partial = (n, gain, lag) => layer(138*n, gain, 13, hold-lag, 30, 0, 0, -.035*n, 0, lag);
  add(id, note, layer(138, .47, 8, hold, 35, 2, -cutoff, -.035),
    partial(low, nose ? .21 : .29, 2), partial(high, strength, 7),
    ...(nose ? [layer(276, nose, 22, 142, 39, 1, -360, -.07)] : []));
}
vowel('i',1470,2,18,.19,'Pic aigu à 2,48 kHz, risque de sifflet.');
vowel('u',890,2,13,.17,'Second pic abaissé à 1,79 kHz pour le u.');
vowel('ou',360,2,6,.14,'Grave compact, surveiller la proximité du o.');
vowel('e',1270,3,16,.20,'Ouverture accrue par H3, éclat de H16.');
vowel('eu',830,3,11,.18,'Arrondi par H11, voisin du schwa.');
vowel('o',470,3,7,.16,'H3 et H7 pour ouvrir le ou.');
vowel('ai',1120,4,14,.22,'Médium plus ouvert que é.');
vowel('oeu',790,4,10,.19,'H4 et H10 pour séparer cœur et feu.');
vowel('or',580,4,8,.17,'H8 renforce le haut du o ouvert.');
vowel('a',930,6,11,.23,'Ouverture forte autour de 828 Hz.');
vowel('aa',680,5,9,.21,'Recul vers H9, distinction selon accent.');
vowel('schwa',770,3,12,.10,'Centre peu marqué, confusion possible avec eu.');
vowel('in',1060,4,15,.22,'Bourdon léger et haut médium clair.',.18);
vowel('an',690,5,9,.16,'Ouverture grave avec bourdon intermédiaire.',.26);
vowel('on',420,3,6,.14,'Bourdon dominant, risque de ou.',.33);
vowel('un',800,4,11,.18,'Centre arrondi, contraste avec in variable.',.23);

function glide(id, start, end, ms, cutoff, note) {
  add(id, note, layer(138,.42,5,ms-12,17,2,-cutoff),
    layer(start,.21,6,ms-17,14,0,0,2*(end-start)/ms),
    layer(276,.16,4,ms-14,14,0,0,2*(690-276)/ms));
}
glide('j',2484,1518,82,1320,'Descente rapide depuis i.');
glide('hui',1794,1380,94,860,'Descente plus courte depuis u, contexte /ɥa/ artificiel.');
glide('w',690,1380,102,430,'Montée depuis ou vers a.');

function stop(id, filter, burst, breath, pre, note) {
  const noise = (gain, hold, tail, cut, at) => layer(120,gain,1,hold,tail,4,cut,0,0,at);
  add(id, note, noise(.51,burst,7,filter,pre), noise(.16,2,breath,filter,pre+burst),
    ...(pre ? [layer(126,.46,4,pre,10,2,-240,.16)] : []));
}
stop('p',-690,4,15,0,'Explosion diffuse et courte dans le grave.');
stop('t',3450,6,22,0,'Jet aigu suivi de souffle.');
stop('k',1450,10,29,0,'Jet plus long et moins aigu que t.');
stop('b',-560,3,9,42,'Prévoisement long et détente sourde.');
stop('d',3000,5,10,34,'Prévoisement bref, détente aiguë.');
stop('g',1120,8,13,39,'Prévoisement et détente médiane prolongée.');

function friction(id, cut, attack, hold, release, voice, note) {
  add(id,note,layer(120,.4,attack,hold,release,4,cut),
    ...(voice ? [layer(132,voice,5,hold+attack,release,2,-600,-.04,.06)] : []));
}
friction('f',650,22,58,27,0,'Souffle large à entrée lente.');
friction('v',740,17,54,20,.49,'Voix dominante sur souffle diffus.');
friction('s',3540,8,86,20,0,'Sifflement concentré dans les aigus.');
friction('z',3220,9,74,18,.30,'Sifflement aigu avec vibration grave.');
friction('ch',1060,15,90,26,0,'Friction plus large et longue que s.');
friction('zh',990,13,82,23,.38,'Friction médiane et voix soutenue.');
add('m','Fermeture grave et sortie douce.',layer(132,.48,10,68,23,2,-240),layer(264,.24,8,65,21));
add('n','Bourdon et ouverture vers 1,6 kHz.',layer(132,.45,7,61,18,2,-440),layer(1452,.14,24,38,20,0,0,4));
add('gn','Glissement palatal prolongé.',layer(132,.43,8,79,27,2,-690),layer(2376,.18,23,61,24,0,0,-14));
add('l','Voix claire, médium mobile sans souffle.',layer(138,.44,4,58,22,2,-1020),layer(414,.23,6,55,20,0,0,4.5));
add('r','Grain irrégulier, limite entre râpe et souffle.',layer(128,.42,6,72,22,2,-820,0,1.1),layer(120,.18,15,53,25,4,-960));
