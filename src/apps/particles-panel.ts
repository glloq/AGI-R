import { PARTICLE_LOOKS, particleWhen } from '../content/particle-looks';
import { PARTICLE_KINDS, PARTICLE_LIMITS, PARTICLE_WAYS, type ParticleJet, type ParticleKind, type ParticleWay, type ParticleWhen } from '../content/particles';
import { button, el, field, hint } from './dom';

/*
 * « Particules » (docs/175): what comes out of an object, from where, how much and when. The same
 * sheet in the inspector of Construire (the object of the level) and in Meshs (the asset).
 */

const WAY_LABELS: Record<ParticleWay, string> = { up: 'Vers le haut', down: 'Vers le bas', front: 'Vers l’avant', back: 'Vers l’arrière', left: 'Vers la gauche', right: 'Vers la droite' };

export interface ParticlesHost {
  readonly jets: readonly ParticleJet[];
  /** They are those the kit gives this machine: nothing is written in the level yet. */
  readonly usual?: boolean;
  /** The kit gives this object particles of its own: they can be brought back. */
  readonly restore?: (() => void) | undefined;
  /** The moments it can wait for. */
  readonly whens: readonly ParticleWhen[];
  /** What `work` means for this object. */
  readonly works?: string | undefined;
  /** It holds a piece while it works: its particles may come over a part of the work. */
  readonly shares?: boolean | undefined;
  /** The objects a jet can follow. */
  readonly sources: readonly { readonly id: string; readonly label: string }[];
  /** Where the first jet comes out. */
  readonly spot: readonly [number, number, number];
  write(jets: ParticleJet[], live: boolean): void;
  /** The button that chooses the place, and what it does. */
  readonly pick?: { readonly label: string; readonly title: string; run(rank: number): void } | undefined;
}

const comma = (value: number, digits = 2) => String(Number(value.toFixed(digits))).replace('.', ',');

export function particlesSheet(host: ParticlesHost): HTMLElement {
  const sheet = el('div', { className: 'form-settings platform-settings particles-sheet' });
  // A slider being dragged and the next change start from the same list.
  const jets = [...host.jets];
  const write = (rank: number, change: { [K in keyof ParticleJet]?: ParticleJet[K] | undefined }, live = false) => {
    jets[rank] = Object.fromEntries(Object.entries({ ...jets[rank]!, ...change }).filter(([, value]) => value !== undefined)) as unknown as ParticleJet;
    host.write([...jets], live);
  };
  const select = <T extends string>(label: string, key: string, options: readonly (readonly [T, string])[], now: T, change: (value: T) => void) => {
    const choice = el('select', {}, ...options.map(([value, text]) => new Option(text, value)));
    choice.value = now;
    choice.dataset[key] = '';
    choice.onchange = () => change(choice.value as T);
    return field(label, choice);
  };
  jets.forEach((jet, rank) => {
    const look = PARTICLE_LOOKS[jet.kind];
    const card = el('fieldset', { className: 'particles-jet' }, el('legend', {}, jets.length > 1 ? `${look.label} · ${rank + 1}` : look.label));
    card.dataset.particlesJet = String(rank);
    const slider = (label: string, key: 'amount' | 'size' | 'speed' | 'life' | 'spread' | 'area', value: number, [min, max, step]: readonly [number, number, number], text: (value: number) => string) => {
      const range = el('input', { type: 'range', min: String(min), max: String(max), step: String(step), value: String(value) });
      range.setAttribute('aria-label', label);
      range.dataset.particles = key;
      const output = el('output', {}, text(value));
      range.oninput = () => { output.textContent = text(range.valueAsNumber); write(rank, { [key]: range.valueAsNumber }, true); };
      range.onchange = () => write(rank, { [key]: range.valueAsNumber });
      return el('label', { className: 'settings-slider form-param' }, label, range, output);
    };
    // Another kind: its own look, the place and the moment kept.
    card.append(select<ParticleKind>('Sorte', 'particlesKind', PARTICLE_KINDS.map(kind => [kind, PARTICLE_LOOKS[kind].label]), jet.kind,
      kind => write(rank, { kind, amount: undefined, size: undefined, speed: undefined, life: undefined, spread: undefined, color: undefined })));
    if (host.pick) {
      const pick = button(host.pick.label, () => host.pick!.run(rank), host.pick.title);
      pick.dataset.particlesPick = '';
      card.append(pick);
    }
    const color = el('input', { type: 'color', value: jet.color ?? look.color });
    color.dataset.particlesColor = '';
    color.onchange = () => write(rank, { color: color.value });
    card.append(
      select<ParticleWay>('Sort', 'particlesWay', PARTICLE_WAYS.map(way => [way, WAY_LABELS[way]]), jet.to ?? 'up', to => write(rank, { to })),
      slider('Quantité', 'amount', jet.amount ?? look.amount, [1, PARTICLE_LIMITS.amount, 1], value => String(value)),
      slider('Taille', 'size', jet.size ?? look.size, [0.005, 0.5, 0.005], value => `${comma(value * 100, 1)} cm`),
      field(jet.kind === 'confetti' && !jet.color ? 'Couleur (mélangées)' : 'Couleur', color));

    const when = particleWhen(jet);
    const words: Record<ParticleWhen, string> = { always: 'Toujours', work: host.works ?? 'Pendant qu’il marche', signal: 'Tant qu’un objet est actif', clip: 'Quand une animation le demande' };
    const offered = host.whens.includes(when) ? host.whens : [...host.whens, when];
    card.append(select<ParticleWhen>('Quand', 'particlesWhen', offered.filter(item => item !== 'signal' || host.sources.length || when === 'signal').map(item => [item, words[item]]), when, value => write(rank, {
      when: value === 'always' ? undefined : value, on: value === 'signal' ? jet.on ?? host.sources[0]?.id : undefined, during: value === 'work' ? jet.during : undefined,
    })));
    if (when === 'signal') card.append(select('Objet', 'particlesSource', host.sources.map(({ id, label }) => [id, label] as const), jet.on ?? '', on => write(rank, { on })));
    if (when === 'clip') card.append(hint('Dans Animer, choisissez cet objet puis la propriété « Débit des particules » : 1 pour les faire sortir, 0 pour les arrêter.'));
    if (when === 'work' && host.shares) {
      const [from, to] = jet.during ?? [0, 1];
      const percent = (label: string, value: number, change: (value: number) => [number, number]) => {
        const input = el('input', { type: 'number', min: '0', max: '100', step: '1', value: String(Math.round(value * 100)) });
        input.dataset.particlesDuring = label;
        input.onchange = () => write(rank, { during: change(Math.max(0, Math.min(1, (input.valueAsNumber || 0) / 100))) });
        return field(label, input);
      };
      const all = el('input', { type: 'checkbox', checked: jet.during === undefined });
      all.dataset.particlesAll = '';
      all.onchange = () => write(rank, { during: all.checked ? undefined : [0.3, 0.7] });
      card.append(el('label', { className: 'settings-check' }, all, 'Tout le temps qu’elle tourne'));
      if (jet.during) card.append(el('div', { className: 'particles-during' }, percent('De (% du travail)', from, value => [Math.min(value, to), to]), percent('À (%)', to, value => [from, Math.max(value, from)])));
    }

    const at = (['Gauche ↔ droite', 'Bas ↔ haut', 'Arrière ↔ avant'] as const).map((label, axis) => {
      const range = el('input', { type: 'range', min: '-1', max: '1', step: '0.01', value: String(jet.at[axis]) });
      range.setAttribute('aria-label', label);
      range.dataset.particlesAt = String(axis);
      const text = (value: number) => `${Math.round(value * 100)} %`;
      const output = el('output', {}, text(jet.at[axis]!));
      const change = (live: boolean) => { output.textContent = text(range.valueAsNumber); write(rank, { at: jets[rank]!.at.map((value, k) => (k === axis ? range.valueAsNumber : value)) as [number, number, number] }, live); };
      range.oninput = () => change(true);
      range.onchange = () => change(false);
      return el('label', { className: 'settings-slider form-param' }, label, range, output);
    });
    const more = el('details', { className: 'particles-more' }, el('summary', {}, 'Réglages fins'),
      slider('Vitesse', 'speed', jet.speed ?? look.speed, [0, 6, 0.05], value => `${comma(value)} m/s`),
      slider('Durée', 'life', jet.life ?? look.life, [0.2, 6, 0.1], value => `${comma(value, 1)} s`),
      slider('Dispersion', 'spread', jet.spread ?? look.spread, [0, 1, 0.05], value => `${Math.round(value * 100)} %`),
      slider('Largeur de sortie', 'area', jet.area ?? 0, [0, 3, 0.05], value => `± ${comma(value)} m`),
      el('p', { className: 'hint' }, 'Place sur l’objet, depuis son centre (50 % : le bord) :'), ...at);
    more.dataset.particlesMore = '';
    more.open = opened.has(rank);
    more.ontoggle = () => { if (more.open) opened.add(rank); else opened.delete(rank); };
    const remove = button('Retirer ces particules', () => host.write(jets.filter((_, k) => k !== rank), false));
    remove.dataset.particlesRemove = '';
    card.append(more, remove);
    sheet.append(card);
  });
  if (host.usual) sheet.prepend(hint('Particules d’origine de cette machine. Changez-les ou retirez-les : le réglage ne vaut que pour cet objet.'));
  const row = el('div', { className: 'particles-actions' });
  if (jets.length < PARTICLE_LIMITS.jets) {
    const add = button(jets.length ? '+ Autres particules' : '+ Ajouter des particules', () => host.write([...jets, { kind: 'steam', at: [...host.spot] }], false));
    add.dataset.particlesAdd = '';
    row.append(add);
  }
  if (host.restore) {
    const back = button('Rétablir l’origine', host.restore, 'Reprend les particules d’origine de cette machine');
    back.dataset.particlesRestore = '';
    row.append(back);
  }
  sheet.append(row);
  return sheet;
}
/** The fine settings left open, by rank: the sheet is made again at each change. */
const opened = new Set<number>();

/** The fold in short, read while it is closed. */
export const particlesSummary = (jets: readonly ParticleJet[], usual: boolean) => jets.length ? `· ${[...new Set(jets.map(jet => PARTICLE_LOOKS[jet.kind].label.toLowerCase()))].join(', ')}${usual ? ' (origine)' : ''}` : '';
