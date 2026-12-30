import { builtMoves } from '../content/built-moves';
import { askedMode, leftOut, modePassages, modesOf } from '../content/character-modes';
import { ownClips } from '../content/characters';
import { GOES, RESTS } from '../content/own-moves';
import { conditionText, reactionsOf, termText, triggerText } from '../content/reaction-words';
import type { Condition, Reaction } from '../content/reactions';
import type { Entity } from '../content/room';
import { doing } from '../runtime/own-moves';
import { SLIME_FOLLOW_DEFAULTS } from '../runtime/slime-steering';
import type { World } from '../runtime/world';

/*
 * What a character does, sees and answers while a level runs (docs/238 § 7): the trial of « Personnages »
 * and the diagnosis of a test read the very world of the game. Nothing of it is written.
 */
export interface WatchLine { readonly at: number; readonly kind: 'move' | 'clip' | 'mood' | 'plays' | 'refuses'; readonly text: string; /** The movement, the animation or the reaction it is about. */ readonly id?: string }
export interface Waiting { readonly reaction: Reaction; readonly when: string; readonly why: string | undefined }
const metres = (value: number) => `${(Math.round(value * 10) / 10).toFixed(1).replace('.', ',')} m`;

/** How near it notices R-01 (m), by its own settings; undefined: it does not mind it. */
export function noticesAt(entity: Entity): number | undefined {
  const { mechanism } = entity;
  if (entity.slime) return entity.slime.sight ?? SLIME_FOLLOW_DEFAULTS.detectionRange;
  if (entity.companion) return entity.companion.range;
  return mechanism?.type === 'clerk' || mechanism?.type === 'z-pet' ? mechanism.range : undefined;
}
/** The terms that hold a condition back now, in words; none: it is met. */
function missing(world: World, condition: Condition, memory?: string): string {
  // Of its moods, in their own words.
  const only = memory === undefined ? undefined : askedMode(condition, memory), out = memory === undefined ? undefined : leftOut(condition, memory);
  if (only !== undefined) return `seulement en « ${only} »`;
  if (out) return `pas en ${out.map(name => `« ${name} »`).join(' ni en ')}`;
  const failing = condition.mode === 'all' ? condition.terms.filter(term => !world.reactions!.condition({ mode: 'all', terms: [term] })) : condition.terms;
  return `il manque une condition : ${condition.mode === 'all' && failing.length ? failing.map(term => termText(world.room, term)).join(' et ') : conditionText(world.room, condition)}`;
}

export class CharacterWatch {
  readonly lines: WatchLine[] = [];
  private readonly names: ReadonlyMap<string, string>;
  private readonly clips: ReadonlyMap<string, string>;
  private readonly about: ReadonlySet<string>;
  /** The memory of its modes, what makes it pass from one to another, and the reactions whose only effect is seen on its body. */
  private readonly memory: string | undefined;
  private readonly causes = new Map<string, string>();
  private readonly shown = new Set<string>();
  private cause: string | undefined;
  private readonly playing = new Set<string>();
  private readonly spot: [number, number] = [NaN, NaN];
  private still = 1;
  private did = '';
  private since = 0;
  private mood: string | undefined;
  private heard: object | undefined;
  /** Incremented at each new line. */
  revision = 0;

  constructor(readonly world: World, readonly entity: Entity) {
    const { room } = world, modes = modesOf(room, entity);
    this.names = new Map(builtMoves(entity).map(({ id, label }) => [id, label]));
    const stands = new Set([entity.moves, ...Object.values(entity.modeTraits ?? {}).map(({ moves }) => moves)].flatMap(moves => Object.values(moves ?? {})));
    this.clips = new Map(ownClips(room, entity.id).filter(({ id }) => !stands.has(id)).map(({ id, label }) => [id, label]));
    this.about = new Set([
      ...reactionsOf(room, entity.id).map(({ reaction }) => reaction.id),
      ...(room.reactions ?? []).filter(reaction => (modes && JSON.stringify(reaction).includes(`"memory":"${modes.memory}"`)) || reaction.do.some(step => 'clip' in step && typeof step.clip === 'string' && this.clips.has(step.clip))).map(({ id }) => id),
    ]);
    this.memory = modes?.memory;
    for (const { reaction, when } of modes ? modePassages(room, modes.memory).passages : []) this.causes.set(reaction.id, 'after' in when ? `au bout de ${String(when.after).replace('.', ',')} s` : this.short(triggerText(room, when)));
    for (const { id, do: steps } of room.reactions ?? []) if (steps.every(step => (step.do === 'play' && this.clips.has(step.clip)) || ('gesture' in step && 'entity' in step && step.entity === entity.id))) this.shown.add(id);
    world.reactions?.trace(true);
    this.heard = world.reactions?.log.at(-1);
    this.mood = this.mode();
  }

  /** Its own name is not said again. */
  private short(text: string) { return text.replace(`« ${this.entity.label} » `, 'il '); }
  private at() {
    const { entity, world } = this;
    return world.slimes?.actor(entity.id)?.at ?? world.position(entity);
  }
  private mode(): string | undefined {
    const modes = modesOf(this.world.room, this.entity), value = modes && this.world.reactions?.memory(modes.memory);
    return typeof value === 'number' ? modes!.names[value - 1] : undefined;
  }
  private note(kind: WatchLine['kind'], text: string, id?: string) {
    this.lines.push({ at: this.world.seconds, kind, text, ...(id === undefined ? {} : { id }) });
    if (this.lines.length > 60) this.lines.shift();
    this.revision++;
  }

  /** After each step of the game. */
  step(seconds: number) {
    const { world, entity } = this, [x = 0, , z = 0] = this.at();
    const gone = Math.hypot(x - this.spot[0], z - this.spot[1]);
    this.still = gone > 1e-4 && gone < 0.5 ? 0 : this.still + seconds;
    this.spot[0] = x; this.spot[1] = z;
    // What starts it comes first, then what it does.
    const log = world.reactions?.log ?? [], from = this.heard ? log.lastIndexOf(this.heard as (typeof log)[number]) + 1 : 0;
    const refused: WatchLine[] = [];
    let answered = false;
    for (const entry of log.slice(from)) {
      const made = entry.reaction !== undefined && this.about.has(entry.reaction) ? world.room.reactions?.find(({ id }) => id === entry.reaction) : undefined;
      if (!made) continue;
      if (entry.text.startsWith('lancée') || entry.text.startsWith('relancée')) {
        const cause = this.causes.get(made.id);
        if (cause !== undefined) { if (!cause.startsWith('au bout')) { this.cause = cause; answered = true; } continue; }
        answered = true;
        if (!this.shown.has(made.id)) this.note('plays', `« ${made.label} »`, made.id);
      } else if (entry.text.includes('condition fausse')) refused.push({ at: world.seconds, kind: 'refuses', text: `« ${made.label} » ne se fait pas : ${missing(world, made.if!, this.memory)}`, id: made.id });
    }
    // Something else answered: what is for another mood is no news.
    if (!answered) for (const { text, id } of refused) this.note('refuses', text, id);
    this.heard = log.at(-1) ?? this.heard;
    const mode = this.mode();
    if (mode !== this.mood) { this.mood = mode; if (mode !== undefined) this.note('mood', `Passe en « ${mode} » : ${this.cause ?? this.timed(mode) ?? 'une réaction le demande'}`, mode); this.cause = undefined; }
    const now = doing(entity, this.host())?.id ?? (this.still < 0.15 ? GOES : RESTS);
    if (now !== this.did) {
      const name = this.names.get(now);
      this.did = now;
      this.since = world.seconds;
      if (name) this.note('move', name, now);
    }
    for (const [id, label] of this.clips) {
      const on = world.animation?.status(id) === 'playing';
      if (on === this.playing.has(id)) continue;
      if (on) { this.playing.add(id); this.note('clip', label, id); } else this.playing.delete(id);
    }
  }
  /** Come to a mode by itself, after some time. */
  private timed(mode: string) {
    const passage = this.memory === undefined ? undefined : modePassages(this.world.room, this.memory).passages.find(({ to, when }) => to === mode && 'after' in when);
    return passage && this.causes.get(passage.reaction.id);
  }
  private host() {
    const { world } = this;
    return { companions: world.companions, slimes: world.slimes, seconds: world.seconds, clerk: (id: string) => world.clerk(id), zPet: (id: string) => world.zPet(id) };
  }

  /** What it does now, and since when. */
  get now() {
    const played = [...this.playing].map(id => this.clips.get(id)!);
    return { move: played.length ? played.join(', ') : this.names.get(this.did) ?? 'Ne bouge pas', mode: this.mood, seconds: this.world.seconds - this.since };
  }

  /** What it sees of R-01, and why not. */
  sees(): string {
    const { world, entity } = this, range = noticesAt(entity);
    const at = this.at(), away = Math.hypot(world.player[0] - at[0]!, world.player[2] - at[2]!);
    if (range === undefined) return `R-01 est à ${metres(away)}. Il ne le regarde pas.`;
    const slime = world.slimes?.actor(entity.id), dog = world.companions?.snapshot()[entity.id], pet = world.zPet(entity.id), clerk = world.clerk(entity.id);
    if (slime?.order === 'asleep') return `Il dort. R-01 est à ${metres(away)}.`;
    if (slime ? slime.steering.detected : dog ? dog.near : pet ? pet.near : clerk ? clerk.phase !== 'work' : false) return `Il voit R-01, à ${metres(away)}.`;
    if (away > range) return `Il voit R-01 jusqu’à ${metres(range)} : R-01 est trop loin, à ${metres(away)}.`;
    return `R-01 est assez près (${metres(away)}, il voit jusqu’à ${metres(range)}), mais il ne le voit pas : ${clerk ? 'R-01 n’est pas devant le comptoir.' : 'quelque chose les sépare.'}`;
  }

  /** The reactions this character sets off, and what holds each of them back now. */
  waiting(): Waiting[] {
    const { world, entity } = this, { room } = world, done = new Set(world.reactions?.snapshot().done ?? []);
    return reactionsOf(room, entity.id).filter(({ roles }) => roles.has('trigger')).map(({ reaction }) => {
      const held = reaction.if && !world.reactions!.condition(reaction.if) ? missing(world, reaction.if, this.memory) : '';
      const why = reaction.enabled === false ? 'désactivée' : reaction.once && done.has(reaction.id) ? 'déjà faite, une seule fois par partie' : held || undefined;
      return { reaction, when: this.short(reaction.when.map(trigger => triggerText(room, trigger)).join(', ou ')), why };
    });
  }
}
