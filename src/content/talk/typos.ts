import type { ZiaWordFamily } from '../zia-keywords';

/**
 * What the player meant to write (docs/192, lot REPLIQUES-2): « bonojur », « mercii », « jai » without its
 * apostrophe, phone shorthand. Read only when the words as written say nothing, and loaded only by a
 * level with a base of conversation. A correct word close to another is left alone (`REAL`).
 */

/** Phone shorthand and words written as they sound. */
const SHORT: Readonly<Record<string, string>> = {
  slt: 'salut', bjr: 'bonjour', bsr: 'bonsoir', cc: 'coucou', mrc: 'merci', dsl: 'desole', pk: 'pourquoi', pq: 'pourquoi', pkoi: 'pourquoi', pourkoi: 'pourquoi',
  koi: 'quoi', kwa: 'quoi', ki: 'qui', cv: 'ca va', sava: 'ca va', mdp: 'mot de passe', jsuis: 'je suis', chuis: 'je suis', chui: 'je suis', c: 'c est', g: 'j ai',
  tro: 'trop', bi1: 'bien', kel: 'quel', kom: 'comme', kan: 'quand', vazy: 'vas y', jms: 'jamais', jai: 'j ai', cest: 'c est', dacord: 'd accord', idoit: 'idiot', oki: 'ok', wi: 'oui', bcp: 'beaucoup',
};

/** Common words one letter away from a word she knows, and with another meaning. */
const REAL = new Set(('moins parce partir pourrait cause avis chance mode classe commence changer campagne montre poste presence sorte oeuvre marie marque quant aupres armes piece outre '
  + 'parole chine maire marine stade regard coups perte personnage clairement atteindre contenu chateau naturel etape boite concept agent chasse complet sommet portee balle foret contient '
  + 'metro monte belge enceinte cesse former patients soumis remis soucis tome coute parlait laissant manche industriel creme copie terminer carre marge poete visant charme marins '
  + 'julie chantier masque solaire allee ailes congo pretexte marne crier manager boule conte cris volontaires case troupe laver saut alger plume refuge bulle boston ouvrier foire ames cahier '
  + 'allure marbre patrie porto annexe bars lame revers victoria bague rejete bonnet compagne creature encre pair annie complice revues aires directive mails brave boue carter colleges mans renard '
  + 'voeux cheville firme maree repute concret cross decors ratio arte gage sobre taxis allier bacteries borne colin fonte matins allen constance jouet store chargement pale perou coll cuisse '
  + 'bonte clin perle clarte regis cases state fire mefier rein bijou calvin souper corpus tank tchad flipper here unit crete dante mare mere pere pourrai pourriez fourmi banane '
  + 'connaissez connaisse connaissent boules defile abouti classer causer casier chasser entendre etendre detente chatte dame mamie '
  + 'cours site fille jeune croire pire coupe salle allemagne sort longue frais premieres montrer projets mauvaise couple metres comite crise etranger election verre '
  + 'conseiller monter marc ferait paroles soutenir comte constitue gare exception menace apparait courte plat live foule rentree juges electronique corse ange montee soutient '
  + 'folie fonde innovation chris defend conseillers forcer violent chaise executif livrer jules portait chair colle brut contribuer contribue constituer contenus francis '
  + 'posee chaos leon courbe franchise francoise turc echanger soutiens metre volet livret resto jane davis franchir rassembler contenter grade libye plaint brune rassemble '
  + 'bruce croiser maintenance orage short compteur violer virage brute fonder coude perles conseillere niger viole chars depens coureur feras livree ordures prepares spot '
  + 'herite close progresse rente foncier croisee cole').split(' '));

const root = (token: string) => (token.length > 3 ? token.replace(/(es|s|x|e)$/, '') : token);
const squeeze = (token: string) => token.replace(/(.)\1+/g, '$1');

/** Letters added, missing, changed or swapped between two words, up to `most` (more: `most` + 1). */
function slips(a: string, b: string, most: number) {
  if (Math.abs(a.length - b.length) > most) return most + 1;
  let before: number[] = [], last = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(last[j]! + 1, row[j - 1]! + 1, last[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j]!, before[j - 2]! + 1);
    }
    before = last;
    last = row;
  }
  return last[b.length]!;
}

/** The word of `aims` that `token` misspells, or undefined when none or several fit as well. */
function nearest(token: string, aims: ReadonlySet<string>) {
  const flat = squeeze(token), swapped = `${token[1]}${token[0]}`;
  let best: string | undefined, fewest = 3, several = false;
  for (const aim of aims) {
    let count = 0;
    if (squeeze(aim) !== flat) {
      // The first letter is seldom wrong; four letters are too few to guess, unless two were swapped.
      if (aim[0] !== token[0] && !aim.startsWith(swapped)) continue;
      if (aim.length < 5 && aim.length !== token.length) continue;
      const most = Math.min(aim.length, token.length) >= 8 ? 2 : 1;
      count = slips(token, aim, most);
      if (count > most || (aim.length < 5 && [...aim].sort().join('') !== [...token].sort().join(''))) continue;
    }
    if (count < fewest) { best = aim; fewest = count; several = false; }
    else if (count === fewest && root(aim) !== root(best!)) several = true;
  }
  return several ? undefined : best;
}

/**
 * The words with their slips mended, or undefined when there is nothing to mend. `own`: the words this
 * level waits for, besides the families. An insult or a threat is guessed from six letters on only.
 */
export function mend(tokens: readonly string[], families: readonly ZiaWordFamily[], own: readonly string[] = []): string[] | undefined {
  const known = new Set<string>(), aims = new Set<string>();
  const learn = (words: readonly string[], from: number) => {
    for (const word of words) for (const token of word.split(' ')) {
      if (token.endsWith('*')) continue;
      known.add(root(token));
      if (token.length >= from) aims.add(token);
    }
  };
  for (const { id, words } of families) learn(words, id === 'insulte' || id === 'menace' ? 6 : 4);
  learn(own, 4);
  let changed = false;
  const mended = tokens.flatMap((token, at) => {
    const now = (text: string) => { changed = true; return text.split(' '); };
    if (token === 'sa' && tokens[at + 1] === 'va') return now('ca');
    // « c », « g » alone: phone shorthand, not what « c’est », « l’as » leave behind.
    if (Object.hasOwn(SHORT, token) && !(token === 'c' && tokens[at + 1]?.startsWith('e'))) return now(SHORT[token]!);
    if (token.length < 3 || known.has(root(token)) || REAL.has(token) || /\d/.test(token)) return [token];
    // « taime », « lascenseur », « jmennuie »: the apostrophes forgotten.
    const [, first, second, rest] = /^(j(?=[mt])|)([djlmt])([aeiou]..+)$/.exec(token) ?? [];
    if (rest && known.has(root(rest))) return now(`${first ? `${first} ` : ''}${second} ${rest}`);
    const aim = token.length > 3 ? nearest(token, aims) : undefined;
    return aim ? now(aim) : [token];
  });
  return changed ? mended : undefined;
}
