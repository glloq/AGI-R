/**
 * Texte → phonèmes (VOIX-1, docs/109 ; VOIX-2, docs/112) : la transcription du dernier testeur de
 * COMPOUI (`tools/compoui/archives-voix/testeurs/09-debit-rapide/ui.js`), complétée par VOIX-2 : un
 * lexique (celui du jeu, `GAME_LEXICON`, puis celui du niveau, `settings.lexicon`), les nombres en
 * toutes lettres, les sigles et codes épelés (« R-01 », « HP »), et quelques règles de lecture de
 * plus (é ouvert devant deux consonnes, -ill-, -tion, i/ou/u devant voyelle). Un petit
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
  // VOIX-2 : mots courants mal devinés par les règles, nombres.
  que: 'k schwa', qui: 'k i', ai: 'e', mes: 'm e', tes: 't e', ses: 's e', cet: 's ai t', super: 's u p ai r', ok: 'o k ai',
  seconde: 's schwa g on d', secondes: 's schwa g on d', second: 's schwa g on', aujourd: 'o zh ou r d', hui: 'hui i', monsieur: 'm schwa s j eu',
  femme: 'f a m', ville: 'v i l', mille: 'm i l', tranquille: 't r an k i l', oh: 'o', ah: 'a', hein: 'in', yes: 'j ai s', wifi: 'w i f i',
  dix: 'd i s', onze: 'on z', douze: 'd ou z', treize: 't r ai z', quatorze: 'k a t or r z', quinze: 'k in z', seize: 's ai z',
  vingt: 'v in', trente: 't r an t', quarante: 'k a r an t', cinquante: 's in k an t', soixante: 's w a s an t', cent: 's an', cents: 's an', vingts: 'v in',
  technique: 't ai k n i k', où: 'ou', es: 'ai', as: 'a', eu: 'u', euh: 'eu', million: 'm i l j on', millions: 'm i l j on', virgule: 'v i r g u l', fils: 'f i s', pays: 'p ai i', œil: 'oeu j', oeil: 'oeu j', yeux: 'j eu',
});

/** Un mot du lexique : `say` s'écrit comme il se dit (« èr zéro un »), ou en codes de phonèmes entre barres (« /ai r/ »). */
export interface SpokenWord {
  readonly word: string;
  readonly say: string;
}

/** Le lexique du jeu : les noms propres que les règles lisent mal. Le lexique du niveau passe avant. */
export const GAME_LEXICON: readonly SpokenWord[] = [
  { word: 'R-01', say: 'èr zéro un' },
  { word: 'AGI-R', say: 'a gé i èr' },
  { word: 'Z Industries', say: 'zèd industries' },
  { word: 'COMPOUI', say: 'compoui' },
];

/** Le nom des lettres, écrit pour être relu par les règles (sigles et codes). */
const LETTER_NAMES: Readonly<Record<string, string>> = {
  a: 'a', b: 'bé', c: 'cé', d: 'dé', e: 'euh', f: 'èf', g: 'gé', h: 'ache', i: 'i', j: 'ji', k: 'ka', l: 'èl', m: 'èm', n: 'èn',
  o: 'ô', p: 'pé', q: 'ku', r: 'èr', s: 'èss', t: 'té', u: 'u', v: 'vé', w: 'doublevé', x: 'ix', y: 'igrèk', z: 'zèd',
};
const spell = (letters: string) => [...letters.toLowerCase()].map(c => LETTER_NAMES[c] ?? c).join(' ');

const UNITS = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize'];
const TENS = ['', 'dix', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante', 'soixante', 'quatre vingt', 'quatre vingt'];
/** Un nombre entier en toutes lettres (jusqu'à 999 999 999 ; au-delà, chiffre à chiffre). */
export function numberWords(n: number): string {
  if (n < 17) return UNITS[n]!;
  if (n < 100) {
    const ten = Math.floor(n / 10), unit = n % 10;
    if (ten === 7 || ten === 9) {
      const rest = n - (ten - 1) * 10;
      return `${TENS[ten]}${ten === 7 && rest === 11 ? ' et' : ''} ${numberWords(rest)}`;
    }
    if (unit === 0) return ten === 8 ? 'quatre vingts' : TENS[ten]!;
    return `${TENS[ten]}${unit === 1 && ten < 8 ? ' et' : ''} ${UNITS[unit]}`;
  }
  if (n < 1000) {
    const hundred = Math.floor(n / 100), rest = n % 100;
    return [hundred > 1 ? UNITS[hundred] : '', 'cent', rest ? numberWords(rest) : ''].filter(Boolean).join(' ');
  }
  if (n < 1_000_000) {
    const thousand = Math.floor(n / 1000), rest = n % 1000;
    return [thousand > 1 ? numberWords(thousand) : '', 'mille', rest ? numberWords(rest) : ''].filter(Boolean).join(' ');
  }
  if (n < 1_000_000_000) {
    const million = Math.floor(n / 1_000_000), rest = n % 1_000_000;
    return [numberWords(million), 'million', rest ? numberWords(rest) : ''].join(' ').trim();
  }
  return [...String(n)].map(d => UNITS[Number(d)]).join(' ');
}
/** Des chiffres : un nombre, ou chiffre à chiffre quand ils commencent par 0 (« 01 », un code). */
const readDigits = (digits: string) => digits.length > 1 && digits.startsWith('0') ? [...digits].map(d => UNITS[Number(d)]).join(' ') : numberWords(Number(digits));
const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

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

const CONSONANT = /^[bcçdfghjklmnpqrstvwxz]/;
/** Une consonne suivie de r ou l (« tr », « bl ») : une seule attaque, le e devant reste muet. */
const CLUSTER = /^[bcdfgkptv][rl]/;

/** Un mot hors dictionnaire, lu lettre à lettre. */
function guessed(input: string): string[] {
  let w = input;
  if (w.length > 3 && w.endsWith('er')) w = w.slice(0, -2) + 'é';
  if (w.length > 3 && w.endsWith('ez')) w = w.slice(0, -2) + 'é';
  if (w.length > 2) w = w.replace(/[sx]$/, '');
  if (w.length > 3) w = w.replace(/[zd]$/, '');
  if (w.length > 2 && w.endsWith('et')) w = w.slice(0, -2) + 'è';
  if (w.length > 2) w = w.replace(/t$/, '');
  const out: string[] = [];
  for (let i = 0; i < w.length;) {
    const tail = w.slice(i), c = w[i]!, next = w[i + 1] ?? '', last = i + 1 === w.length, before = w.slice(0, i);
    // VOIX-2 (docs/112) : graphies que le testeur lisait mal.
    const special: [string, number] | undefined =
      tail.startsWith('ex') ? [i === 0 && VOWEL.test(w[2] ?? '') ? 'ai g z' : 'ai k s', 2]
      : tail.startsWith('tion') && !/[sx]$/.test(before) ? ['s j on', 4]
      : /^(aill|ail$)/.test(tail) ? ['a j', tail.startsWith('aill') ? 4 : 3]
      : /^(eill|eil$)/.test(tail) ? ['ai j', tail.startsWith('eill') ? 4 : 3]
      : /^(ouill|ouil$)/.test(tail) ? ['ou j', tail.startsWith('ouill') ? 5 : 4]
      : /^(euill|euil$|ueill|ueil$)/.test(tail) ? ['eu j', /^(euill|ueill)/.test(tail) ? 5 : 4]
      : tail.startsWith('ill') && i > 0 ? [VOWEL.test(before.at(-1)!) ? 'j' : 'i j', 3]
      : /^[aou]y/.test(tail) && VOWEL.test(w[i + 2] ?? '') ? [{ a: 'ai j', o: 'w a j', u: 'hui j' }[c as 'a' | 'o' | 'u'], 2]
      : tail.startsWith('ou') && VOWEL.test(w[i + 2] ?? '') && !(w[i + 2] === 'e' && i + 3 === w.length) ? ['w', 2]
      : undefined;
    const item = special ? undefined : GRAPHS.find(([a, , nasal]) => tail.startsWith(a) && (!nasal || !(VOWEL.test(tail.slice(a.length)) || tail[a.length] === a.at(-1))));
    let v: string;
    if (special) {
      v = special[0];
      i += special[1];
    } else if (item) {
      v = item[1];
      i += item[0].length;
    } else {
      if (c === 'g' && next === 'u' && /^[eiéèêy]/.test(w[i + 2] ?? '')) { v = 'g'; i++; }
      else if (c === 'g') v = /^[eiéèêy]/.test(next) ? 'zh' : 'g';
      else if (c === 'c') v = /^[eiéèêy]/.test(next) ? 's' : 'k';
      else if (c === 's') v = VOWEL.test(w[i - 1] ?? '') && VOWEL.test(next) ? 'z' : 's';
      else if (last && c === 'e' && out.length) v = '';
      // e devant deux consonnes (« cherche », « personne ») ou une finale dite (« sel », « ballet ») : è.
      else if (c === 'e' && !last && ((CONSONANT.test(next) && CONSONANT.test(w[i + 2] ?? '') && !CLUSTER.test(tail.slice(1)) && !/^(ch|ph|th|gn)/.test(tail.slice(1))) || /^e[rlcf]$/.test(tail))) v = 'ai';
      // i, u devant une voyelle : semi-voyelles (« pièce », « suis »), sauf après « tr », « bl »…
      else if (c === 'i' && i > 0 && VOWEL.test(next) && !(next === 'e' && i + 2 === w.length) && !CLUSTER.test(before.slice(-2))) v = 'j';
      else if (c === 'u' && next === 'i' && i > 0 && !/[qg]$/.test(before)) v = 'hui';
      // o final ou devant « s » + voyelle : o fermé (« bravo », « chose »).
      else if (c === 'o' && (last || (next === 's' && VOWEL.test(w[i + 2] ?? '')))) v = 'o';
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

const NOT_WORD_BEFORE = '(?<![\\p{L}\\p{N}])', NOT_WORD_AFTER = '(?![\\p{L}\\p{N}])';
const CODE = new RegExp(`${NOT_WORD_BEFORE}(\\p{Lu}{1,3})-?(\\d+)${NOT_WORD_AFTER}`, 'gu');
const ACRONYM = new RegExp(`${NOT_WORD_BEFORE}\\p{Lu}{2,3}${NOT_WORD_AFTER}`, 'gu');
/** Une capitale seule (« touche C »), hors A, Y et une élision (« J’ai »). */
const LETTER = new RegExp(`${NOT_WORD_BEFORE}[B-XZ](?![\\p{L}\\p{N}'’])`, 'gu');
const key = (word: string) => word.normalize('NFC').toLocaleLowerCase('fr-FR').trim();

/** Le texte coupé autour des mots du lexique (celui du niveau d'abord, puis celui du jeu). */
function lexiconParts(value: string, lexicon: readonly SpokenWord[]): ({ text: string; said?: true } | { codes: string[] })[] {
  const entries = new Map<string, string>();
  for (const { word, say } of [...lexicon, ...GAME_LEXICON]) if (key(word) && say.trim() && !entries.has(key(word))) entries.set(key(word), say.trim());
  if (!entries.size) return [{ text: value }];
  const pattern = new RegExp(`${NOT_WORD_BEFORE}(?:${[...entries.keys()].sort((a, b) => b.length - a.length).map(escapeRegExp).join('|')})${NOT_WORD_AFTER}`, 'giu');
  const parts: ({ text: string; said?: true } | { codes: string[] })[] = [];
  let from = 0;
  const text = value.normalize('NFC');
  for (const match of text.matchAll(pattern)) {
    parts.push({ text: text.slice(from, match.index) });
    const say = entries.get(key(match[0]))!;
    const codes = /^\/(.*)\/$/s.exec(say);
    parts.push(codes ? { codes: codes[1]!.split(/[\s·]+/).filter(Boolean) } : { text: say, said: true });
    from = match.index + match[0].length;
  }
  parts.push({ text: text.slice(from) });
  return parts;
}

/** Codes, sigles et nombres en mots (« R-01 » → « èr zéro un », « HP » → « ache pé », « 12 » → « douze »). */
function spelled(text: string) {
  return text
    .replace(CODE, (_, letters: string, digits: string) => ` ${spell(letters)} ${readDigits(digits)} `)
    .replace(ACRONYM, word => Object.hasOwn(DICTIONARY, key(word)) || (word.length > 2 && /[AEIOUYÉÈÊ]/u.test(word)) ? word : ` ${spell(word)} `)
    .replace(LETTER, letter => ` ${spell(letter)} `)
    .replace(/\d+/g, digits => ` ${readDigits(digits)} `);
}

/**
 * La suite de phonèmes d'un texte français, comme le testeur 09 la calcule, avec le lexique du jeu
 * et celui du niveau (`lexicon`, prioritaire).
 */
export function transcribe(value: string, lexicon: readonly SpokenWord[] = []): Transcription {
  const out: string[] = [];
  const uncertain = new Set<string>();
  for (const part of lexiconParts(value, lexicon)) {
    if ('codes' in part) {
      if (part.codes.length) out.push(...part.codes, '|');
      continue;
    }
    const words = spelled(part.text).toLocaleLowerCase('fr-FR').match(/\p{L}+|[0-9]|[.!?,;:\n…]|[^\s'’\-–—]/gu) ?? [];
    for (let w of words) {
      if (/^[.!?,;:\n…]$/.test(w)) {
        const stop = w === '\n' ? '.' : w;
        const previous = out.at(-1);
        if (previous !== undefined && isSpeechPause(previous)) {
          if (SPEECH_PAUSES[stop]! >= SPEECH_PAUSES[previous]!) out[out.length - 1] = stop;
        } else if (previous !== undefined) out.push(stop);
        continue;
      }
      if (/^[0-9]$/.test(w)) w = NUMBERS[Number(w)]!;
      if (!/^\p{L}+$/u.test(w)) continue;
      let p: string[];
      if (Object.hasOwn(DICTIONARY, w)) p = DICTIONARY[w]!.split(' ');
      else {
        // A word the lexicon says is not a guess.
        if (!part.said) uncertain.add(w);
        p = guessed(w);
      }
      if (p.length) out.push(...p, '|');
    }
  }
  while (out.at(-1) === '|') out.pop();
  return { tokens: out, uncertain: [...uncertain] };
}
