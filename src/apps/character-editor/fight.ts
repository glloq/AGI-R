import { modesOf, withTraits } from '../../content/character-modes';
import { lifePlan, showsLife } from '../../content/life-bar';
import { armorIn } from '../../content/mode-traits';
import { firesLaser } from '../../content/reaction-words';
import { bodySides, type Entity, type Room } from '../../content/room';
import { button, el, hint } from '../dom';
import { slimeSection } from '../slime-panel';
import type { LifeHost } from './life';

/** « Combat » (docs/238 § 7): the warning before it fires, its weak points, how many shots it takes; in every mood or in one. */
export interface FightHost extends Pick<LifeHost, 'update' | 'figure'> {
  /** Opens one of its movements. */
  move(id: string): void;
  /** Gives R-01 its laser. */
  laser(): void;
  /** Lays the mood in which shots leave it, « Vaincu ». */
  beaten(): void;
  /** Shows what holds in every mood. */
  everywhere(): void;
  /** Opens « Ses réactions ». */
  reactions(): void;
}
type Armor = NonNullable<Entity['armor']>;
const SIDES: Readonly<Record<(typeof bodySides)[number], string>> = { front: 'Devant', back: 'Derrière', left: 'À gauche', right: 'À droite', top: 'Dessus' };
/** What it does when nothing is said (`GUN` of the game). */
const AIM = 1.2, REST = 3.2;
const seconds = (value: number) => `${String(Math.round(value * 100) / 100).replace('.', ',')} s`;

export const fights = (entity: Entity) => entity.slime !== undefined || entity.solid;
/** In a few words, for the list. */
export function fightWord(entity: Entity, mode: string | undefined) {
  const armor = armorIn(entity, mode), aim = entity.slime?.laser ? (mode === undefined ? undefined : entity.modeTraits?.[mode]?.aim) ?? entity.slime.aim : undefined;
  return [...(aim === undefined ? [] : [`vise ${seconds(aim)}`]), ...(armor?.sides ? ['point faible'] : []), ...(armor?.hits ? [`${armor.hits} tirs`] : [])].join(', ') || 'd’origine';
}

export function fightSheet(entity: Entity, room: Room, mode: string | undefined, host: FightHost): HTMLElement {
  const own = modesOf(room, entity) ? mode : undefined, traits = own === undefined ? undefined : entity.modeTraits?.[own];
  const box = el('section', { className: 'char-life' });
  box.dataset.characterFight = own ?? '';
  const { slime } = entity;
  if (slime && own === undefined) box.append(slimeSection(entity, host.update, 'fight'));
  if (slime && own !== undefined) {
    const common = button(slime.laser ? 'Batterie prise au contact et par tir ›' : 'Batterie prise au contact ›', () => host.everywhere(), 'Le même réglage dans toutes ses humeurs');
    common.className = 'link-button';
    common.dataset.characterFightCommon = '';
    box.append(common);
  }
  if (slime?.laser && own !== undefined) {
    const fires = el('input', { type: 'checkbox', checked: traits?.laser !== false });
    fires.dataset.characterModeLaser = '';
    fires.onchange = () => host.update(entity.id, item => withTraits(item, own, { laser: fires.checked ? undefined : false }));
    box.append(el('label', { className: 'char-check' }, fires, 'Tire au laser dans cette humeur'));
  }
  if (slime?.laser) {
    const write = (key: 'aim' | 'rest', value: number | undefined) => host.update(entity.id, item => {
      const { [key]: _old, ...rest } = item.slime!;
      void _old;
      return { ...item, slime: value === undefined ? rest : { ...rest, [key]: value } };
    });
    box.append(el('h3', {}, 'Avant de tirer'),
      host.figure('Vise', 'aim', [0.4, 4, 0.1], traits?.aim ?? slime.aim ?? AIM, seconds, value => (own === undefined ? write('aim', value === AIM ? undefined : value) : host.update(entity.id, item => withTraits(item, own, { aim: value })))),
      hint('L’avertissement laissé au joueur : il s’arrête, ses canons rougissent, puis il tire. Plus c’est long, plus R-01 a le temps de se mettre à l’abri.'));
    const pose = button('Son mouvement quand il vise ›', () => host.move('aim'), 'Ce que fait son corps pendant ce temps');
    pose.className = 'link-button';
    pose.dataset.characterFightAim = '';
    box.append(pose);
    if (own === undefined) box.append(host.figure('Repos', 'rest', [0.5, 10, 0.5], slime.rest ?? REST, value => (slime.rest === undefined && value === REST ? '≈ 3 s' : seconds(value)), value => write('rest', value)));
  }
  const armor = armorIn(entity, own) ?? {};
  const armed = (change: { readonly [K in keyof Armor]?: Armor[K] | undefined }) => host.update(entity.id, item => {
    const next = Object.fromEntries(Object.entries({ ...armorIn(item, own), ...change }).filter(([, value]) => value !== undefined)) as Armor;
    if (own !== undefined) return withTraits(item, own, { armor: next });
    const { armor: _old, ...rest } = item;
    void _old;
    return Object.keys(next).length ? { ...rest, armor: next } : rest;
  });
  if (entity.solid) {
    box.append(el('h3', {}, 'Où un tir le touche'));
    const ticks = el('div', { className: 'char-ticks' });
    for (const side of bodySides) {
      const input = el('input', { type: 'checkbox', checked: !armor.sides || armor.sides.includes(side) });
      input.dataset.characterFightSide = side;
      // One side at least: a character nothing reaches is one that is not solid.
      input.disabled = input.checked && armor.sides?.length === 1;
      if (input.disabled) input.title = 'Un tir doit pouvoir le toucher quelque part';
      input.onchange = () => {
        const left = bodySides.filter(item => (item === side ? input.checked : !armor.sides || armor.sides.includes(item)));
        armed({ sides: left.length === bodySides.length ? undefined : left });
      };
      ticks.append(el('label', { className: 'char-check' }, input, SIDES[side]));
    }
    box.append(ticks, hint(armor.sides ? 'Ailleurs, il pare le tir.' : 'Décochez les côtés où il pare les tirs : les autres sont ses points faibles.'),
      host.figure('Encaisse', 'hits', [1, 20, 1], armor.hits ?? 1, value => (value === 1 ? '1 tir' : `${value} tirs`), value => armed({ hits: value === 1 ? undefined : value })),
      hint(armor.hits ? `« Reçoit un tir laser » arrive au ${armor.hits}ᵉ tir ; chacun des autres est « encaisse un tir ».` : 'Le nombre de tirs avant que « reçoit un tir laser » arrive.'));
    if (firesLaser(room)) {
      const say = button('Ce qu’il fait à chaque tir ›', () => host.reactions(), 'Le mouvement joué quand il encaisse ou pare un tir');
      say.className = 'link-button';
      say.dataset.characterFightReactions = '';
      box.append(say);
    }
    if (own === undefined) box.append(...lifeSection(entity, room, host));
    if (!firesLaser(room)) {
      const give = button('Donner le tir laser à R-01', () => host.laser(), 'Dès le départ. En jeu : X maintenu pour viser, lâché pour tirer');
      give.dataset.characterFightLaser = '';
      box.append(hint('Rien ne tire au laser dans ce niveau : ce qui précède ne sert pas encore.'), give);
    }
  }
  if (own !== undefined && (traits?.armor || traits?.aim !== undefined)) {
    const back = button('Comme dans ses autres humeurs', () => host.update(entity.id, item => withTraits(item, own, { armor: undefined, aim: undefined })));
    back.dataset.characterFightReset = '';
    box.append(back);
  }
  return box;
}

/** « Sa barre de vie »: shown or not, and what empties it. */
function lifeSection(entity: Entity, room: Room, host: FightHost): Node[] {
  const plan = lifePlan(room, entity), parts: Node[] = [el('h3', {}, 'Sa barre de vie')];
  if (plan) {
    const shown = el('input', { type: 'checkbox', checked: showsLife(entity, plan) });
    shown.dataset.characterFightLife = '';
    shown.onchange = () => host.update(entity.id, item => {
      const { lifeBar: _old, ...rest } = item;
      void _old;
      return showsLife(rest, plan) === shown.checked ? rest : { ...rest, lifeBar: shown.checked };
    });
    parts.push(el('label', { className: 'char-check' }, shown, 'Au-dessus de lui pendant le jeu'));
  }
  parts.push(hint(plan?.beatable ? `${plan.total === 1 ? 'Un tir le met' : `${plan.total} tirs le mettent`} hors d’action, toutes ses humeurs comprises. R-01 la voit dès qu’il a son laser.`
    : plan ? 'Elle se remplit après le dernier tir : aucun tir ne le met hors d’action.' : 'Pas de barre : un tir ne lui fait encore rien.'));
  if (!plan?.beatable && !modesOf(room, entity)) {
    const beat = button('Vaincu quand elle est vide', () => host.beaten(), 'Ajoute l’humeur « Vaincu » et le tir qui y mène, modifiables ensuite');
    beat.dataset.characterFightBeaten = '';
    parts.push(beat);
  }
  return parts;
}
