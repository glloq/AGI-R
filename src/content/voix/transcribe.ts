/**
 * Texte → phonèmes (VOIX-1, docs/109) : la transcription du dernier testeur de COMPOUI
 * (`tools/compoui/archives-voix/testeurs/09-debit-rapide/ui.js`) portée telle quelle. Un petit
 * dictionnaire des mots courants du jeu, puis une lecture lettre à lettre (graphies françaises,
 * nasales, c/g doux, s entre voyelles, finales muettes). Les codes sont ceux de `phonemes-fr.json` ;
 * `|` est la courte coupure entre deux mots, la ponctuation garde son signe (pause plus longue).
 * Pur : ni son ni DOM, partagé par le jeu (à la demande) et le Lab.
 */

const DICTIONARY: Readonly<Record<string, string>> = Object.assign(Object.create(null) as Record<string, string>, {
  le: 'l schwa', la: 'l a', les: 'l e', un: 'un', une: 'u n', des: 'd e', du: 'd u', de: 'd schwa', ce: 's schwa', cette: 's ai t', ces: 's e',
  et: 'e', est: 'ai', sont: 's on', il: 'i l', elle: 'ai l', ils: 'i l', elles: 'ai l', je: 'zh schwa', tu: 't u', on: 'on', nous: 'n ou', vous: 'v ou',
  me: 'm schwa', te: 't schwa', se: 's schwa', pas: 'p a', ne: 'n schwa', non: 'n on', oui: 'w i', ça: 's a', va: 'v a', fait: 'f ai', fais: 'f ai',
  vers: 'v ai r', dans: 'd an', sur: 's u r', sous: 's ou', par: 'p a r', pour: 'p ou r', avec: 'a v ai k', sans: 's an', au: 'o', aux: 'o',
  tout: 't ou', tous: 't ou', plus: 'p l u', bien: 'b j in', très: 't r ai', ici: 'i s i', là: 'l a', vite: 'v i t',
  robot: 'r o b o', robots: 'r o b o', sas: 's a s', porte: 'p or r t', portes: 'p or r t', cube: 'k u b', brun: 'b r un',
  ouvre: 'ou v r', ouvrir: 'ou v r i r', ferme: 'f ai r m', fermer: 'f ai r m e', prends: 'p r an', prendre: 'p r an d r',
  active: 'a k t i v', désactive: 'd e z a k t i v', lumière: 'l u m j ai r', lampe: 'l an p', allume: 'a l u m', éteins: 'e t in',
  bouton: 'b ou t on', pousse: 'p ou s', tire: 't i r', lève: 'l ai v', pose: 'p o z', coupe: 'k ou p', chou: 'ch ou', joue: 'zh ou', cœur: 'k oeu r', coeur: 'k oeu r', queue: 'k eu', cas: 'k a', ca: 'k a', moteur: 'm or t oeu r',
  gauche: 'g o ch', droite: 'd r w a t', avance: 'a v an s', recule: 'r schwa k u l', arrête: 'a r ai t', tourne: 't ou r n', bouge: 'b ou zh',
  sortie: 's or r t i', sortir: 's or r t i r', ouvert: 'ou v ai r', ouverte: 'ou v ai r t', fermé: 'f ai r m e',
  vert: 'v ai r', verte: 'v ai r t', rouge: 'r ou zh', bleu: 'b l eu', bleue: 'b l eu', jaune: 'zh o n', code: 'k or d', clé: 'k l e',
  essai: 'ai s ai', test: 't ai s t', bonjour: 'b on zh ou r', salut: 's a l u', merci: 'm ai r s i', batterie: 'b a t r i',
  zero: 'z e r o', zéro: 'z e r o', deux: 'd eu', trois: 't r w a', quatre: 'k a t r', cinq: 's in k', six: 's i s', sept: 's ai t', huit: 'hui i', neuf: 'n oeu f',
  c: 's', d: 'd', j: 'zh', l: 'l', m: 'm', n: 'n', qu: 'k', s: 's', t: 't',
  // VOIX-1 : les noms du jeu.
  zia: 'z i a', gris: 'g r i', roux: 'r ou',
});

const NUMBERS = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf'];
const VOWEL = /^[aeiouyàâäéèêëîïôöùûüœ]/;
/** Graphies de plusieurs lettres ; la 3e case : nasale (pas devant une voyelle ni une consonne doublée). */
const GRAPHS: readonly (readonly [string, string, 1?])[] = [
  ['eaux', 'o'], ['eau', 'o'], ['oeu', 'oeu'], ['œu', 'oeu'], ['ain', 'in', 1], ['ein', 'in', 1], ['oin', 'w in', 1], ['ien', 'j in', 1],
  ['aim', 'in', 1], ['in', 'in', 1], ['im', 'in', 1], ['un', 'un', 1], ['um', 'un', 1], ['an', 'an', 1], ['am', 'an', 1], ['en', 'an', 1], ['em', 'an', 1], ['on', 'on', 1], ['om', 'on', 1],
  ['ch', 'ch'], ['gn', 'gn'], ['ph', 'f'], ['th', 't'], ['sh', 'ch'], ['qu', 'k'], ['ou', 'ou'], ['oi', 'w a'], ['au', 'o'], ['eu', 'eu'], ['ai', 'ai'], ['ei', 'ai'],
];
const LETTERS: Readonly<Record<string, string>> = {
  a: 'a', à: 'a', â: 'aa', ä: 'a', b: 'b', ç: 's', d: 'd', e: 'schwa', é: 'e', è: 'ai', ê: 'ai', ë: 'ai', f: 'f', h: '', i: 'i', î: 'i', ï: 'i', j: 'zh', k: 'k', l: 'l', m: 'm', n: 'n',
  o: 'or', ô: 'o', ö: 'eu', p: 'p', q: 'k', r: 'r', t: 't', u: 'u', ù: 'u', û: 'u', ü: 'u', v: 'v', w: 'w', x: 'k s', y: 'i', ÿ: 'i', z: 'z', œ: 'oeu',
};

/** Pause après chaque signe (ms, avant le débit et les réglages de la voix). `|` : entre deux mots. */
export const SPEECH_PAUSES: Readonly<Record<string, number>> = { '|': 24, ',': 70, ';': 110, ':': 120, '.': 175, '?': 165, '!': 185, '…': 220 };
export const isSpeechPause = (token: string) => Object.hasOwn(SPEECH_PAUSES, token);

/** Un mot hors dictionnaire, lu lettre à lettre. */
function guessed(input: string): string[] {
  let w = input;
  if (w.length > 3 && w.endsWith('er')) w = w.slice(0, -2) + 'é';
  if (w.length > 3 && w.endsWith('ez')) w = w.slice(0, -2) + 'é';
  if (w.length > 3) w = w.replace(/[sxzd]$/, '');
  const out: string[] = [];
  for (let i = 0; i < w.length;) {
    const tail = w.slice(i), c = w[i]!, next = w[i + 1] ?? '', last = i + 1 === w.length;
    const item = GRAPHS.find(([a, , nasal]) => tail.startsWith(a) && (!nasal || !(VOWEL.test(tail.slice(a.length)) || tail[a.length] === a.at(-1))));
    let v: string;
    if (item) {
      v = item[1];
      i += item[0].length;
    } else {
      if (c === 'g' && next === 'u' && /^[eiéèêy]/.test(w[i + 2] ?? '')) { v = 'g'; i++; }
      else if (c === 'g') v = /^[eiéèêy]/.test(next) ? 'zh' : 'g';
      else if (c === 'c') v = /^[eiéèêy]/.test(next) ? 's' : 'k';
      else if (c === 's') v = VOWEL.test(w[i - 1] ?? '') && VOWEL.test(next) ? 'z' : 's';
      else if (last && c === 'e' && out.length) v = '';
      else if (last && c === 't' && w.length > 3) v = '';
      else v = LETTERS[c] ?? '';
      i++;
      if (next === c && !VOWEL.test(c)) i++;
    }
    if (v) out.push(...v.split(' '));
  }
  return out;
}

export interface Transcription {
  /** Codes de phonèmes et signes de pause, dans l'ordre. */
  readonly tokens: readonly string[];
  /** Mots lus lettre à lettre (hors dictionnaire). */
  readonly uncertain: readonly string[];
}

/** La suite de phonèmes d'un texte français, comme le testeur 09 la calcule. */
export function transcribe(value: string): Transcription {
  const out: string[] = [];
  const uncertain = new Set<string>();
  const words = value.normalize('NFC').toLocaleLowerCase('fr-FR').match(/\p{L}+|[0-9]|[.!?,;:\n…]|[^\s'’\-–—]/gu) ?? [];
  for (let w of words) {
    if (/^[.!?,;:\n…]$/.test(w)) {
      const stop = w === '\n' ? '.' : w;
      const previous = out.at(-1);
      if (previous !== undefined && isSpeechPause(previous) && SPEECH_PAUSES[stop]! >= SPEECH_PAUSES[previous]!) out[out.length - 1] = stop;
      continue;
    }
    if (/^[0-9]$/.test(w)) w = NUMBERS[Number(w)]!;
    if (!/^\p{L}+$/u.test(w)) continue;
    let p: string[];
    if (Object.hasOwn(DICTIONARY, w)) p = DICTIONARY[w]!.split(' ');
    else {
      uncertain.add(w);
      p = guessed(w);
    }
    if (p.length) out.push(...p, '|');
  }
  while (out.at(-1) === '|') out.pop();
  return { tokens: out, uncertain: [...uncertain] };
}
