import { laserDamage, LASER_DAMAGE, touchDamage } from '../content/laser-damage';
import { ROUTE_POINTS, type Room } from '../content/room';
import { el } from './dom';
import { wayTracing } from './way-tool';

type Entity = Room['entities'][number];
type Slime = NonNullable<Entity['slime']>;
type Update = (id: string, change: (entity: Entity) => Entity, live?: boolean) => void;

const TEMPERS: Record<Slime['temper'], { label: string; title: string }> = {
  curious: { label: 'Curieux', title: 'Suit R-01, s’arrête près de lui et le regarde' },
  hunter: { label: 'Chasseur', title: 'Va jusqu’à toucher R-01, puis recule' },
};
const metres = (value: number) => `${String(Math.round(value * 100) / 100).replace('.', ',')} m`;

/**
 * « Slime » (SLIME-1, docs/147): how it behaves, how far it sees, how fast it goes, where it walks. « Personnages » shows it
 * in two sheets, `nature` and `fight`, its sight beside what it hears and its patrol in « Construire ».
 */
export function slimeSection(entity: Entity, update: Update, part: 'all' | 'nature' | 'fight' = 'all'): HTMLElement {
  const slime = entity.slime!;
  const section = el('section', { className: 'form-settings platform-settings' }, ...(part === 'all' ? [el('h3', {}, 'Slime')] : []));
  section.dataset.slimeSettings = slime.temper;
  const write = (change: Partial<Slime>, live = false) => {
    let next: Entity | undefined;
    update(entity.id, item => (next = { ...item, slime: Object.fromEntries(Object.entries({ ...item.slime!, ...change }).filter(([, value]) => value !== undefined)) as Slime }), live);
    if (!live && next) section.replaceWith(slimeSection(next, update, part));
  };
  /** A row of buttons, one pressed. */
  const choices = (name: string, key: string, now: string, options: readonly (readonly [string, string, string, () => void])[]) => {
    const row = el('div', { className: 'platform-choices', role: 'group' }, ...options.map(([value, label, title, onclick]) => {
      const button = el('button', { type: 'button', className: 'platform-choice', title }, label);
      button.dataset[key] = value;
      button.setAttribute('aria-pressed', String(now === value));
      button.onclick = onclick;
      return button;
    }));
    row.setAttribute('aria-label', name);
    return row;
  };
  const fight = part !== 'nature', nature = part !== 'fight';
  if (nature) section.append(choices('Comportement', 'slimeTemper', slime.temper, (Object.keys(TEMPERS) as Slime['temper'][]).map(temper => [temper, TEMPERS[temper].label, TEMPERS[temper].title, () => write({ temper })])),
    el('p', { className: 'hint' }, `${TEMPERS[slime.temper].title}. ${part === 'nature' ? 'Ce qu’il fait alors se règle dans « Réactions »' : 'Ce qui se passe alors se règle plus bas, ou dans Orchestrer'} : « voit », « perd de vue », « touche R-01 », « est rentré chez lui ».`));
  const slider = (label: string, key: 'sight' | 'speed' | 'damage' | 'grab', value: number, min: number, max: number, step: number, words: (value: number) => string) => {
    const range = el('input', { type: 'range', min: String(min), max: String(max), step: String(step), value: String(value) });
    range.setAttribute('aria-label', label);
    range.dataset.slime = key;
    const output = el('output', {}, words(value));
    range.oninput = () => { output.textContent = words(range.valueAsNumber); write({ [key]: range.valueAsNumber }, true); };
    range.onchange = () => write({ [key]: range.valueAsNumber });
    section.append(el('label', { className: 'settings-slider form-param' }, label, range, output));
  };
  if (part === 'all') slider('Voit jusqu’à', 'sight', slime.sight ?? 6, 1, 15, 0.5, metres);
  if (nature) slider('Vitesse', 'speed', slime.speed ?? 1.15, 0.2, 2.5, 0.05, value => `${metres(value)}/s`);
  // SLIME-3: the jumps it makes by itself.
  if (nature) section.append(el('h3', {}, 'Saut'), choices('Saut', 'slimeJump', slime.jump ?? 'none', [
    ['none', 'Aucun', 'Contourne ce qui lui barre la route, sans sauter', () => write({ jump: undefined })],
    ['low', 'Petit', 'Saute de 17 cm, de temps en temps et par-dessus un petit obstacle', () => write({ jump: 'low' })],
    ['high', 'Grand', 'Saute de 85 cm, de temps en temps et par-dessus une caisse', () => write({ jump: 'high' })],
    ['random', 'Au hasard', 'Tantôt un petit saut, tantôt un grand', () => write({ jump: 'random' })],
  ]));

  // The battery is R-01's life bar (greg, 2026-12-31). Only a hunter hurts by touching, in its sheet or in one of its moods.
  if (fight) {
    const angry = Object.entries(entity.modeTraits ?? {}).filter(([, traits]) => traits.temper === 'hunter' && !traits.out).map(([name]) => `« ${name} »`);
    section.append(el('h3', {}, 'Au contact'));
    if (slime.temper === 'hunter' || angry.length) {
      slider('Batterie perdue à chaque contact', 'grab', touchDamage(slime), 0, 50, 1, value => `${value} %`);
      section.append(el('p', { className: 'hint' }, `${slime.temper === 'hunter' ? '' : `Seulement quand il est chasseur : ${angry.join(', ')}. `}Après un contact, il recule et laisse R-01 une seconde. Batterie vide, la partie est perdue.`));
    } else {
      const hunt = el('button', { type: 'button', className: 'platform-choice', title: TEMPERS.hunter.title }, 'Le rendre chasseur');
      hunt.dataset.slimeHunt = '';
      hunt.onclick = () => write({ temper: 'hunter' });
      section.append(el('p', { className: 'hint' }, 'Curieux, il s’arrête près de R-01 sans le blesser. Chasseur, il le touche et lui prend de la batterie.'), hunt);
    }
  }

  // SLIME-4: its cannons, and what a hit does.
  if (fight) section.append(el('h3', {}, 'Canons laser'), choices('Canons laser', 'slimeLaser', slime.laser ? 'stun' : 'none', [
    ['none', 'Aucun', 'Ses flancs restent fermés', () => write({ laser: undefined, damage: undefined })],
    ['stun', 'Tire au laser', `Touché, R-01 perd le contrôle une seconde et ${LASER_DAMAGE} % de batterie`, () => write({ laser: 'stun', damage: undefined })],
  ]));
  if (fight && slime.laser) {
    slider('Batterie perdue par tir reçu', 'damage', laserDamage(slime), 0, 100, 1, value => `${value} %`);
    section.append(el('p', { className: 'hint' }, 'Batterie vide, la partie est perdue ; la capsule la recharge. Dans un niveau sans batterie (R-01 › Batterie), un tir sonne seulement.'));
  }
  if (part === 'all' && slime.laser) section.append(el('p', { className: 'hint' }, `Il s’arrête et vise ${String(slime.aim ?? 1.2).replace('.', ',')} s, le bout de ses canons rougit, puis il tire. Se mettre à l’abri ou bouger au dernier moment fait rater le tir.`));

  // SLIME-2: asleep until a reaction wakes it, and where it walks while it does not see R-01.
  if (nature) section.append(el('h3', {}, 'Au début'), choices('Au début', 'slimeStart', slime.asleep ? 'asleep' : 'awake', [
    ['awake', 'Éveillé', 'Guette R-01 dès le début', () => write({ asleep: undefined })],
    ['asleep', 'Endormi', 'Ne bouge pas tant qu’une réaction d’Orchestrer ne le réveille pas', () => write({ asleep: true })],
  ]));
  if (part !== 'all') return section;
  const patrol = slime.patrol;
  const points = patrol?.points ?? [[2, 0]];
  section.append(el('h3', {}, 'Patrouille'), choices('Patrouille', 'slimePatrol', patrol ? (patrol.closed ? 'closed' : 'back') : 'none', [
    ['none', 'Aucune', 'Attend sur place', () => write({ patrol: undefined })],
    ['back', 'Aller-retour', 'Va de point en point, puis revient par les mêmes', () => write({ patrol: { points } })],
    ['closed', 'En boucle', 'Va de point en point, puis revient droit chez lui', () => write({ patrol: { points, closed: true } })],
  ]));
  // TRAJETS-3: its points clicked in the view, as those of the mobile robots.
  if (wayTracing.start) {
    const trace = el('button', { type: 'button', className: 'platform-choice platform-trace', title: 'Un clic par point dans la vue ; Entrée pour finir, Échap pour annuler' }, patrol ? 'Retracer le trajet' : 'Tracer le trajet');
    trace.dataset.routeTrace = entity.id;
    trace.onclick = () => wayTracing.start?.(entity.id);
    section.append(trace);
  }
  if (!patrol) return section;
  const place = (next: typeof patrol.points) => write({ patrol: { ...patrol, points: next } });
  const within = (value: number) => Math.max(-20, Math.min(20, Math.round((Number.isFinite(value) ? value : 0) * 100) / 100));
  const list = el('ol', { className: 'platform-points' }, ...patrol.points.map((point, index) => {
    const fields = (['x', 'z'] as const).map((axis, k) => {
      const input = el('input', { type: 'number', step: '0.1', min: '-20', max: '20', value: String(point[k]) });
      input.setAttribute('aria-label', `Point ${index + 1}, ${axis}`);
      input.dataset.slimePoint = `${index}:${axis}`;
      input.onchange = () => place(patrol.points.map((item, at) => at === index ? (k ? [item[0], within(input.valueAsNumber)] : [within(input.valueAsNumber), item[1]]) : item));
      return el('label', {}, axis, input);
    });
    const remove = el('button', { type: 'button', className: 'platform-point-remove', title: 'Retirer ce point' }, '×');
    remove.disabled = patrol.points.length === 1;
    remove.onclick = () => place(patrol.points.filter((_, at) => at !== index));
    return el('li', {}, el('span', { className: 'platform-label' }, `Point ${index + 1}`), ...fields, remove);
  }));
  const add = el('button', { type: 'button', className: 'platform-point-add' }, '+ Point');
  add.dataset.slimeAdd = '';
  add.disabled = patrol.points.length >= ROUTE_POINTS;
  add.onclick = () => { const [x, z] = patrol.points.at(-1)!; place([...patrol.points, [within(x), within(z + 2)]]); };
  section.append(list, add, el('p', { className: 'hint' }, 'Les points se glissent aussi dans la vue 3D. Il patrouille sans se presser, et part après R-01 dès qu’il le voit.'));
  return section;
}
