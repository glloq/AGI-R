import { startMode } from '../../content/character-modes';
import { armorIn } from '../../content/mode-traits';
import type { Entity, Room } from '../../content/room';
import { TICK_SECONDS } from '../../core/clock';
import { frontYaw } from '../../runtime/facing';
import { LiveRun } from '../animation-editor/live-run';
import { CharacterWatch, noticesAt } from '../character-watch';

/*
 * « Essayer » (docs/238 § 2): what a character does when R-01 comes, goes, touches it or fires at it. The very world
 * of the game, run in the view: R-01 alone is led by hand, and a character that travels stays at its place.
 */
export type TrialId = 'near' | 'away' | 'press' | 'shot' | 'parry' | 'bump' | 'ram' | 'calm';
export interface Trial { readonly id: TrialId; readonly label: string; readonly title: string }
const TRIALS: readonly Trial[] = [
  { id: 'near', label: 'R-01 approche', title: 'R-01 arrive devant lui et y reste' },
  { id: 'away', label: 'R-01 s’en va', title: 'R-01 est devant lui, puis s’éloigne' },
  { id: 'press', label: 'R-01 le touche (E)', title: 'R-01 est devant lui et appuie sur E' },
  { id: 'shot', label: 'Touché par un tir', title: 'Un tir laser de R-01 l’atteint' },
  { id: 'parry', label: 'Touché ailleurs', title: 'Un tir laser l’atteint hors de ses points faibles' },
  { id: 'bump', label: 'R-01 le bouscule', title: 'R-01 le heurte sur le côté, sans élan' },
  { id: 'ram', label: 'R-01 lui fonce dedans', title: 'R-01 le heurte sur le côté, assez fort pour le renverser' },
  { id: 'calm', label: 'Laissé tranquille', title: 'R-01 est au loin : ce qu’il fait de lui-même, au repos' },
];
export const trialLabel = (trial: TrialId) => TRIALS.find(({ id }) => id === trial)!.label;
export const trialsOf = (entity: Entity, mode?: string): readonly Trial[] => TRIALS.filter(({ id }) => (id === 'calm' ? false : id === 'bump' || id === 'ram' ? entity.companion?.knock !== undefined : id === 'parry' ? entity.solid && armorIn(entity, mode)?.sides !== undefined : id === 'press' ? entity.mechanism?.type === 'clerk' || entity.mechanism?.type === 'z-pet' : id === 'shot' ? entity.solid : true));

/** How long a trial lasts (s): long enough for what comes of it. */
export const TRIAL_SECONDS = 14;
/** From where R-01 stands before it to the shock (m). */
const REACH = 0.23;
/** R-01 in the trial (m/s), and when it starts to do something (s). */
const PACE = 1.1, RUN = { bump: 1.1, ram: 2.2 } as const, CUE = { near: 0.8, away: 3, press: 2.5, shot: 1.5, parry: 1.5, bump: 1.2, ram: 1.2, calm: Infinity } as const;

/** The level as the trial has it: the character stays at its place, in the mode shown. */
function staged(room: Room, entity: Entity, mode: string | undefined): Room {
  const entities = room.entities.map(item => {
    if (item.id !== entity.id || !item.route || item.courier) return item;
    const { route: _route, ...rest } = item;
    void _route;
    if (!rest.modeTraits) return rest;
    return { ...rest, modeTraits: Object.fromEntries(Object.entries(rest.modeTraits).map(([name, { way: _way, ...traits }]) => { void _way; return [name, traits]; })) };
  });
  const still = { ...room, entities };
  return mode === undefined ? still : startMode(still, entity.id, mode);
}

export class Stage extends LiveRun {
  readonly watch: CharacterWatch;
  /** Told at each step, and once it is over. */
  told: ((over: boolean) => void) | undefined;
  /** Where R-01 stands far from it and before it; one place alone when there is no more room. */
  readonly far: readonly [number, number];
  readonly near: readonly [number, number];
  private readonly floor: number;
  private readonly centre: readonly [number, number];
  private along: number;
  private acted = false;
  over = false;
  /** Lines written when R-01 did its part: none after them, nothing answered it. */
  private before = 0;
  private pressed = true;

  constructor(private readonly source: { readonly room: Room; readonly entity: Entity; readonly mode: string | undefined; readonly trial: TrialId }) {
    super(staged(source.room, source.entity, source.mode));
    const { entity, trial } = source, { world } = this;
    const [x, y, z] = entity.position;
    this.centre = [x, z];
    this.floor = y - entity.size[1] / 2;
    const sight = noticesAt(entity) ?? 1.5, half = Math.max(entity.size[0], entity.size[2]) / 2;
    const close = half + 0.45, far = Math.max(sight, close) + 1.2;
    // On its side to run into it.
    const front = entity.slime ? 0 : frontYaw(entity) + (trial === 'bump' || trial === 'ram' ? Math.PI / 2 : 0), fits = (d: number, turn: number) => world.canSpawn([x + Math.sin(turn) * d, this.floor, z + Math.cos(turn) * d]);
    let found: { near: number; far: number; turn: number } | undefined;
    // Before it first, then on its sides; the longest way that is free.
    for (let k = 0; k < 24; k++) {
      const turn = front + Math.ceil(k / 2) * (k % 2 ? 1 : -1) * Math.PI / 12;
      const start = [close, close + 0.25, close + 0.5].find(d => fits(d, turn));
      if (start === undefined) continue;
      let end = start;
      while (end + 0.1 <= far && fits(end + 0.1, turn)) end += 0.1;
      if (!found || end > found.far + 0.3) found = { near: start, far: end, turn };
      if (end + 0.1 > far) break;
    }
    const place = (d: number): [number, number] => (found ? [x + Math.sin(found.turn) * d, z + Math.cos(found.turn) * d] : [world.player[0], world.player[2]]);
    this.near = place(found?.near ?? 0);
    this.far = place(found?.far ?? 0);
    this.along = trial === 'press' || trial === 'away' ? 0 : 1;
    this.put();
    this.watch = new CharacterWatch(world, world.room.entities.find(({ id }) => id === entity.id)!);
  }

  private put() {
    const x = this.near[0] + (this.far[0] - this.near[0]) * this.along, z = this.near[1] + (this.far[1] - this.near[1]) * this.along;
    this.world.testPlace([x, this.floor, z], Math.atan2(x - this.centre[0], z - this.centre[1]));
  }
  /** Why nothing came of it, once R-01 had time to do its part. */
  get silence(): string | undefined {
    const { trial, entity } = this.source, waited = this.world.seconds - CUE[trial];
    if (!this.acted || waited < (trial === 'near' || trial === 'away' ? 4 : 1.5) || this.watch.revision > this.before) return undefined;
    if (trial === 'bump' || trial === 'ram') return 'Il ne l’a pas senti : il n’y a pas la place, ici, de le heurter sur le côté.';
    if (trial === 'press') return this.pressed ? 'Il ne répond pas à E.' : 'E n’a rien fait : il ne peut pas être touché d’ici.';
    if (trial === 'parry') return 'Le tir est paré, et rien ne le montre : choisissez un mouvement pour « Quand il pare un tir » dans « Ses réactions ».';
    if (trial === 'shot') return 'Un tir ne lui fait rien. Pour qu’il réagisse : « Ses réactions », ou un passage d’humeur « reçoit un tir laser » dans Construire.';
    return noticesAt(entity) === undefined ? 'Il ne regarde pas R-01 : ce personnage n’a pas de réaction à son approche.' : 'Il le voit, mais aucun mouvement n’est choisi pour ce moment. Choisissez-en un dans « Ses réactions ».';
  }
  /** Changed while it runs: tried again from the start by the atelier. */
  override follow() { this.over = true; }

  override tick() {
    if (this.over) return;
    const { trial, entity } = this.source, way = Math.hypot(this.far[0] - this.near[0], this.far[1] - this.near[1]);
    const seconds = this.world.seconds;
    if (seconds >= CUE[trial]) {
      const runs = trial === 'bump' || trial === 'ram', hit = way > 0 ? -REACH / way : 0;
      // It runs into it, then stands back.
      const goal = runs ? (this.acted ? 0 : hit) : trial === 'near' ? 0 : trial === 'away' ? 1 : this.along, step = way > 0 ? (runs && !this.acted ? RUN[trial] : PACE) * TICK_SECONDS / way : 1;
      if (this.along !== goal) { this.along = goal > this.along ? Math.min(goal, this.along + step) : Math.max(goal, this.along - step); this.put(); }
      if (!this.acted && (!runs || this.along === goal)) {
        this.acted = true;
        this.before = this.watch.revision;
        if (trial === 'press') this.pressed = this.world.interact(entity.id);
        if (trial === 'shot') this.world.takeShot(entity.id);
        const knock = entity.companion?.knock;
        if (runs && knock) this.world.knock(entity, trial === 'ram' ? knock.falls : knock.falls / 2);
        if (trial === 'parry') this.world.reactions?.shot(entity.id, 'parried');
      }
    }
    this.world.step(0, 0, TICK_SECONDS);
    this.stepped?.();
    this.watch.step(TICK_SECONDS);
    if (this.world.seconds >= TRIAL_SECONDS) this.over = true;
    this.told?.(this.over);
  }
}
