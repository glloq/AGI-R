import { expect, test } from 'vitest';
import { animationAdvice, conditionRemarks, failureNote, noteText } from '../src/content/animation/advice';
import * as referenceScenes from './fixtures/scenes/animation-scenes';
import type { AnimationClip, Animations } from '../src/content/animation/schema';
import { World } from '../src/runtime/world';
import { animatedRoom, clipState, prop, ticks, toggle } from './animation-helpers';

type Track = AnimationClip['tracks'][number];
const clipOf = (id: string, tracks: Track[], more: Partial<AnimationClip> = {}): AnimationClip =>
  ({ id, label: id, duration: 4, delay: 0, speed: 1, loop: 'none', end: 'hold', autoplay: false, phase: 0, priority: 0, tracks, ...more });
const keys = (id: string, target: string, property: string, values: unknown[], enabled = true) =>
  ({ id, type: 'keys', enabled, targets: [target], property, keys: values.map((v, index) => ({ t: index, v })) }) as unknown as Track;
const entity = (id: string, solid: boolean, mechanism?: { type: string; clip?: string }) => ({ id, label: id.toUpperCase(), solid, position: [0, 0, 0], size: id === 'barrier' ? [3, 0.1, 0.1] : [0.2, 1, 0.2], ...(mechanism ? { mechanism } : {}) });
const roomOf = (clips: AnimationClip[], entities: ReturnType<typeof entity>[] = [], links: { from: string; to: string; input?: string }[] = []) =>
  ({ entities, links, animations: { clips, cameras: [] } satisfies Animations });
const kinds = (room: Parameters<typeof animationAdvice>[0]) => animationAdvice(room).map(item => `${item.clip}:${item.kind}`);

test('une animation que rien ne lance est signalée, avec le geste qui la fait démarrer', () => {
  const slide = keys('k', 'crate', 'motion.offset', [[0, 0, 0], [0, 0, 1]]);
  const room = roomOf([
    clipOf('alone', [slide]),
    clipOf('auto', [slide], { autoplay: true }),
    clipOf('played', [slide]),
    clipOf('inner', [slide]),
    clipOf('commanded', [slide]),
    clipOf('unwired', [slide]),
    clipOf('dimmer', [slide]),
    clipOf('stopped-only', [slide]),
    clipOf('main', [
      { id: 'e', type: 'events', enabled: true, events: [{ t: 0, do: 'play', clip: 'played' }, { t: 1, do: 'stop', clip: 'stopped-only' }] },
      { id: 's', type: 'sub', enabled: true, clip: 'inner', at: 0, speed: 1, repeat: 1 } as unknown as Track,
    ], { autoplay: true }),
  ], [
    entity('crate', false), entity('button', false, { type: 'switch' }),
    entity('ctl-a', false, { type: 'animation', clip: 'commanded' }), entity('ctl-b', false, { type: 'animation', clip: 'unwired' }),
    entity('ctl-c', false, { type: 'animation', clip: 'dimmer' }),
    // A block that only reads an animation does not start it.
    entity('state', false, { type: 'animation-state', clip: 'alone' }),
  ], [
    { from: 'button', to: 'ctl-a', input: 'start' },
    // « Arrêter » alone never starts anything; « Avancement » places the animation without a start.
    { from: 'button', to: 'ctl-b', input: 'stop' },
    { from: 'button', to: 'ctl-c', input: 'progress' },
  ]);
  expect(kinds(room)).toEqual(['alone:never-starts', 'unwired:no-start-wire', 'stopped-only:never-starts']);
  const [alone, unwired] = animationAdvice(room);
  expect(alone!.text).toBe('Rien ne lance « alone » : elle ne jouera jamais.');
  expect(alone!.fix).toContain('« Démarre avec le niveau »');
  expect(unwired!.text).toContain('« CTL-B »');
  expect(unwired!.fix).toContain('Reliez « Démarrer »');
});

test('une animation sans piste active est signalée', () => {
  const room = roomOf([
    clipOf('empty', [], { autoplay: true }),
    clipOf('muted', [keys('k', 'crate', 'motion.offset', [[0, 0, 0]], false)], { autoplay: true }),
    // Just made, nothing in it and nothing to start it: one remark, the first thing to do.
    clipOf('fresh', []),
  ], [entity('crate', false)]);
  expect(kinds(room)).toEqual(['empty:nothing-played', 'muted:nothing-played', 'fresh:nothing-played']);
  expect(animationAdvice(room)[0]!.text).toContain('aucune piste');
  expect(animationAdvice(room)[1]!.text).toContain('pistes désactivées');
});

test('un solide qui change de taille ou disparaît à l’image garde son obstacle, un solide simple qui tourne l’emmène (docs/224) : la remarque nomme l’objet et la piste', () => {
  const room = roomOf([clipOf('gate', [
    keys('turn', 'barrier', 'transform.rotation', [[0, 0, 0], [0, 0, 90]]),
    keys('grow', 'barrier', 'transform.scale', [[1, 1, 1], [2, 2, 2]]),
    keys('fade', 'barrier', 'material.opacity', [1, 0]),
    keys('hide', 'barrier', 'visible', [true, false]),
    // Harmless: an opacity that never reaches nothing, a « Visible » that stays on, a simulated move.
    keys('dim', 'barrier', 'material.opacity', [1, 0.4]),
    keys('shown', 'barrier', 'visible', [true, true]),
    keys('slide', 'barrier', 'motion.offset', [[0, 0, 0], [0, 0, 1]]),
    // Not solid: the picture is all there is.
    keys('fan', 'blades', 'transform.rotation', [[0, 0, 0], [0, 360, 0]]),
    // A disabled track does nothing.
    keys('off', 'barrier', 'transform.rotation', [[0, 0, 0], [0, 0, 90]], false),
    { id: 'spin', type: 'behaviour', enabled: true, targets: ['barrier', 'post', 'belt'], property: 'transform.rotation', behaviour: 'spin', params: {}, start: 0 } as unknown as Track,
  ], { autoplay: true })], [entity('barrier', true), entity('post', true), entity('belt', true, { type: 'conveyor' }), entity('blades', false)]);
  const advice = animationAdvice(room);
  expect(advice.map(item => `${item.track}:${item.kind}`)).toEqual(['grow:solid-turn', 'fade:solid-hidden', 'hide:solid-hidden', 'spin:solid-turn', 'spin:solid-turn']);
  expect(advice[0]!.text).toContain('change de taille');
  expect(advice[1]!.text).toContain('l’obstacle reste, invisible');
  // A square post turns on itself: the same obstacle at every angle, and how to draw arms on it.
  expect(advice[3]!.text).toBe('« POST » tourne sur lui-même dans « gate » : son obstacle, une boîte carrée autour de cet axe, reste le même à tous les angles.');
  expect(advice[3]!.fix).toContain('« Dessiner les boîtes »');
  // A mechanism decides where its object is.
  expect(advice[4]!.text).toBe('« BELT » est solide et tourne à l’image seulement dans « gate » : son obstacle reste où le niveau le pose, le robot le heurtera au même endroit.');
  expect(advice[4]!.fix).toContain('« Déplacement »');
});

test('une salle sans animation, ou dont tout démarre, n’a aucune remarque', () => {
  expect(animationAdvice({ entities: [], links: [] })).toEqual([]);
  expect(animationAdvice(roomOf([clipOf('ok', [keys('k', 'crate', 'motion.offset', [[0, 0, 0], [0, 0, 1]])], { autoplay: true })], [entity('crate', true)]))).toEqual([]);
});

test('les scènes de référence ANIM n’ont rien à corriger', () => {
  const rooms = Object.entries(referenceScenes).filter(([, make]) => typeof make === 'function');
  expect(rooms.length).toBeGreaterThanOrEqual(6);
  for (const [name, make] of rooms) expect(animationAdvice((make as () => Parameters<typeof animationAdvice>[0])()), name).toEqual([]);
});

const names = {
  entity: (id: string) => ({ go: 'Bouton vert' })[id] ?? id,
  clip: (id: string) => ({ door: 'Porte' })[id] ?? id,
  robot: (action: string) => ({ goto: 'aller à un point', interact: 'actionner un objet' })[action] ?? action,
  event: (kind: string) => ({ sound: 'jouer un son' })[kind] ?? kind,
};
const calm = { blocked: false, error: false, reverse: false };

test('l’état d’une animation se dit avec les noms de la salle et ce qui la débloque', () => {
  expect(conditionRemarks(calm, names)).toEqual([]);
  expect(conditionRemarks({ ...calm, awaited: { kind: 'signal', signal: 'go' } }, names)).toEqual(['attend « Bouton vert » (actionnez-le, ou forcez ce signal)']);
  expect(conditionRemarks({ ...calm, awaited: { kind: 'clip', clip: 'door' } }, names)).toEqual(['attend la fin de « Porte »']);
  expect(conditionRemarks({ ...calm, awaited: { kind: 'robot', action: 'goto' } }, names)).toEqual(['attend que le robot ait fini : aller à un point']);
  expect(conditionRemarks({ ...calm, awaited: { kind: 'delay' } }, names)).toEqual(['attend son délai de départ']);
  expect(conditionRemarks({ ...calm, awaited: { kind: 'queue' }, reverse: true }, names)).toEqual(['en file : une autre animation de son groupe joue', 'joue à l’envers']);
  expect(conditionRemarks({ ...calm, blocked: true }, names)[0]).toContain('elle reprend dès que la voie est libre');
  expect(conditionRemarks({ ...calm, error: true }, names, 'démarrage refusé (groupe occupé)')).toEqual(['départ refusé : une autre animation de son groupe exclusif jouait']);
  expect(conditionRemarks({ ...calm, error: true }, names, 'attente dépassée : arrêt')[0]).toContain('délai maximal');
  expect(conditionRemarks({ ...calm, error: true }, names, 'action du robot refusée (interact)')).toEqual(['le robot n’a pas pu : actionner un objet (hors de portée, ou rien à saisir)']);
  expect(conditionRemarks({ ...calm, error: true }, names)).toEqual(['une attente ou une action du robot a échoué (voir le journal)']);
});

test('une ligne du journal nomme l’action au lieu de son identifiant', () => {
  expect(noteText('robot : goto', names)).toBe('attend le robot : aller à un point');
  expect(noteText('événement : sound', names)).toBe('événement : jouer un son');
  expect(noteText('action du robot refusée (interact)', names)).toBe('le robot n’a pas pu : actionner un objet');
  expect(noteText('départ', names)).toBe('départ');
  expect(['démarrage refusé (groupe occupé)', 'attente dépassée : suite', 'action du robot refusée (goto)', 'départ', 'fin'].map(failureNote)).toEqual([true, true, true, false, false]);
});

test('le moteur dit ce qu’une animation attend par son objet, pas seulement en phrase', () => {
  const slide = { id: 'k', type: 'keys', enabled: true, targets: ['gate'], property: 'motion.offset', keys: [{ t: 0, v: [0, 0, 0] }, { t: 2, v: [0, 0, -1] }] };
  const world = new World(animatedRoom({
    entities: [prop('gate', [2, 0.5, -2], [1, 1, 0.2], true), toggle('go')],
    animations: { cameras: [], clips: [
      { id: 'seq', label: 'Séquence', duration: 2, autoplay: true, tracks: [slide, { id: 'e', type: 'events', enabled: true, events: [{ t: 1, do: 'wait', signal: 'go', otherwise: 'stop', timeout: 1 }] }] },
      { id: 'late', label: 'Tardive', duration: 2, autoplay: true, delay: 5, tracks: [] },
    ] },
  }));
  // The Studio turns the log on; the game leaves it off.
  world.animation!.tracing = true;
  ticks(world, 40);
  expect(clipState(world, 'seq').awaited).toEqual({ kind: 'signal', signal: 'go' });
  expect(clipState(world, 'late').awaited).toEqual({ kind: 'delay' });
  // Past its timeout the wait stops the clip: the flag stays, the log has the reason.
  ticks(world, 40);
  const state = clipState(world, 'seq');
  expect(state.awaited).toBeUndefined();
  expect(state.error).toBe(true);
  const failure = world.animation!.log.filter(entry => entry.clip === 'seq' && failureNote(entry.what)).at(-1)?.what;
  expect(conditionRemarks(state, names, failure)).toEqual(['arrêtée : ce qu’elle attendait n’est pas venu avant le délai maximal']);
});

test('un geste de R-01 coupé par l’action suivante de sa piste est signalé (docs/36 § 12.7)', () => {
  const robot = (actions: unknown[]) => ({ id: 'r', type: 'robot', enabled: true, actions }) as unknown as Track;
  const gestures = [{ id: 'salut', label: 'Salut', keys: [{ t: 0 }, { t: 1.2 }] }, { id: 'hoche', label: 'Hoche', keys: [{ t: 0 }, { t: 0.5 }] }];
  const withGestures = (tracks: Track[]) => ({ entities: [], links: [], animations: { clips: [clipOf('c', tracks, { autoplay: true })], cameras: [], gestures } satisfies Animations });
  // « Hoche » at 0.5 s cuts « Salut » (0 → 1.2 s); a reaction « oui » at 1.5 s cuts nothing… and « Hoche » again at 1.6 is fine.
  const cut = animationAdvice(withGestures([robot([{ t: 0, do: 'gesture', gesture: 'salut' }, { t: 0.5, do: 'gesture', gesture: 'hoche' }, { t: 1.6, do: 'gesture', gesture: 'hoche' }])]));
  expect(cut.map(item => item.kind)).toEqual(['gesture-cut']);
  expect(cut[0]).toMatchObject({ clip: 'c', track: 'r' });
  expect(cut[0]!.text).toBe('Dans « c », le geste « Salut » est coupé à 0,5 s par « Hoche » : il durerait jusqu’à 1,2 s.');
  expect(cut[0]!.fix).toContain('1,2 s ou plus tard');
  // A reaction of the same weight cuts it too; « surprise » does not (it is refused while a gesture plays).
  expect(animationAdvice(withGestures([robot([{ t: 0, do: 'gesture', gesture: 'salut' }, { t: 1, do: 'react', mood: 'yes' }])]))[0]!.text).toContain('par la réaction « yes »');
  expect(kinds(withGestures([robot([{ t: 0, do: 'gesture', gesture: 'salut' }, { t: 1, do: 'react', mood: 'surprise' }])]))).toEqual([]);
  // In order of time, whatever the order of the list; a move in between holds the track: no remark.
  expect(kinds(withGestures([robot([{ t: 0.5, do: 'gesture', gesture: 'hoche' }, { t: 0, do: 'gesture', gesture: 'salut' }])]))).toEqual(['c:gesture-cut']);
  expect(kinds(withGestures([robot([{ t: 0, do: 'gesture', gesture: 'salut' }, { t: 0.2, do: 'goto', to: [1, 1], timeout: 12, otherwise: 'continue' }, { t: 0.5, do: 'gesture', gesture: 'hoche' }])]))).toEqual([]);
  // Exactly at the end: not cut.
  expect(kinds(withGestures([robot([{ t: 0, do: 'gesture', gesture: 'salut' }, { t: 1.2, do: 'gesture', gesture: 'hoche' }])]))).toEqual([]);
});

test('« Actionner » hors de portée : là où le trajet mène R-01, l’objet est trop loin ; un « Aller à » dessus ou tout près règle la remarque', () => {
  const robot = { reach: 0.85, eyeHeight: 0.34 };
  const goto = (t: number, to: [number, number]) => ({ t, do: 'goto' as const, to, timeout: 12, otherwise: 'continue' as const });
  const interact = (t: number, id: string) => ({ t, do: 'interact' as const, entity: id });
  const track = (actions: unknown[]) => ({ id: 'r', type: 'robot', enabled: true, actions }) as unknown as Track;
  const lever = { id: 'lever', label: 'Levier', solid: true, mechanism: { type: 'switch' }, position: [3, 0.5, 0] };
  const room = (actions: unknown[]) => ({ spawn: [0, 0, 0], entities: [lever], links: [], animations: { clips: [clipOf('walk', [track(actions)], { autoplay: true })], cameras: [] } satisfies Animations });
  // From the start, 3 m away: said, with the time, the distance and the reach.
  const far = animationAdvice(room([interact(1, 'lever')]), robot);
  expect(far.map(item => item.kind)).toEqual(['out-of-reach']);
  expect(far[0]!.text).toContain('à 1 s, R-01 actionne « Levier » à 3 m de son œil');
  expect(far[0]!.text).toContain('0,85 m');
  expect(far[0]!.track).toBe('r');
  // Without the robot's measures (content alone), nothing about reach.
  expect(animationAdvice(room([interact(1, 'lever')]))).toEqual([]);
  // A destination on the object (to the centimetre), or near enough: nothing to say.
  expect(animationAdvice(room([goto(0, [3, 0]), interact(1, 'lever')]), robot)).toEqual([]);
  expect(animationAdvice(room([goto(0, [2.5, 0]), interact(1, 'lever')]), robot)).toEqual([]);
  // The order is the times': a destination after the action does not help.
  expect(animationAdvice(room([goto(2, [3, 0]), interact(1, 'lever')]), robot).map(item => item.kind)).toEqual(['out-of-reach']);
  // Too far from a destination elsewhere.
  expect(animationAdvice(room([goto(0, [1, 1]), interact(1, 'lever')]), robot)[0]!.text).toContain('à 2,24 m');
});

test('trajet barré : un « Aller à » tout droit à travers un solide fixe est dit, avec l’objet ; rien sans le corps du robot, ni pour un objet qui bouge', () => {
  const body = { reach: 0.85, eyeHeight: 0.34, radius: 0.2, height: 0.38, step: 0.07 };
  const goto = (t: number, to: [number, number]) => ({ t, do: 'goto' as const, to, timeout: 12, otherwise: 'continue' as const });
  const track = (actions: unknown[]) => ({ id: 'r', type: 'robot', enabled: true, actions }) as unknown as Track;
  const crate = { id: 'crate', label: 'Caisse', solid: true, position: [0, 0.25, -2], size: [0.5, 0.5, 0.5] };
  const room = (actions: unknown[], more: Record<string, unknown> = {}) => ({ spawn: [0, 0, 0], entities: [crate], links: [], animations: { clips: [clipOf('walk', [track(actions)], { autoplay: true })], cameras: [] } satisfies Animations, ...more });
  const said = animationAdvice(room([goto(1, [0, -4])]), body);
  expect(said.map(item => [item.kind, item.action, item.entity])).toEqual([['route-blocked', 0, 'crate']]);
  expect(said[0]!.text).toContain('à 1 s, « Aller à » mène R-01 tout droit à travers « Caisse »');
  expect(said[0]!.fix).toContain('« Contourner »');
  // A destination inside it: said so; the fix is to move it.
  const inside = animationAdvice(room([goto(1, [0.1, -2])]), body)[0]!;
  expect(inside.text).toContain('est dans « Caisse »');
  expect(inside.fix).not.toContain('« Contourner »');
  // Beside it, onto it (« Objet sélectionné »), or without the robot's body: nothing.
  expect(animationAdvice(room([goto(1, [2, -4])]), body)).toEqual([]);
  expect(animationAdvice(room([goto(1, [0, -2])]), body)).toEqual([]);
  expect(animationAdvice(room([goto(1, [0, -4])]), { reach: 0.85, eyeHeight: 0.34 })).toEqual([]);
  // Moved by a reaction: not a fixed obstacle.
  const moved = { reactions: [{ do: [{ do: 'animate', entity: 'crate', tracks: [{ property: 'motion.offset', keys: [{ t: 0, v: [1, 0, 0] }] }] }] }] };
  expect(animationAdvice(room([goto(1, [0, -4])], moved), body)).toEqual([]);
});
