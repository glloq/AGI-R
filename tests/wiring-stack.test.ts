import { expect, test } from 'vitest';
import type { AnimationClip, AnimationTrack } from '../src/content/animation/schema';
import { type Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { deleteRule, retargets } from '../src/content/wiring-edit';
import { ruleSentences, stackText, wiringWarnings } from '../src/content/wiring-reading';
import { ruleSources, type Rule } from '../src/content/wiring-rules';
import { readStack, STACK, stackTimeline, type Stack, type StackStep } from '../src/content/wiring-stack';
import { nextStackLabel, removeStack, rewriteStack, stackAction, stackIssue, stackOptions, writeStack } from '../src/content/wiring-stack-write';
import { withLabObjectives } from './fixtures/scenes/sandbox-objectives';
import { stackLabRoom } from './fixtures/scenes/stack-lab';
import { World } from '../src/runtime/world';
import { animatedRoom, clipState, light, logic, prop, TICK, ticks, toggle } from './animation-helpers';

const slide: AnimationTrack = { id: 'bouge', type: 'keys', enabled: true, targets: ['caisse'], property: 'motion.offset', keys: [{ t: 0, v: [0, 0, 0] }, { t: 0.5, v: [1, 0, 0] }] } as AnimationTrack;

// Two switches, two lamps, a counter, a crate that an animation moves.
const room = (links: unknown[] = []) => roomSchema.parse(animatedRoom({
  entities: [
    { ...toggle('a'), label: 'Interrupteur' }, { ...toggle('b', [3, 0.5, 2]), label: 'Second interrupteur' },
    { ...light('lampe'), label: 'Lampe' }, { ...light('voyant', [1, 2.6, 0]), label: 'Voyant' },
    { ...logic('total', { type: 'count', min: 0, max: 9, wrap: false }), label: 'Total' }, prop('caisse', [1, 0.2, 1]),
  ],
  links,
  animations: { clips: [{ id: 'glisse', label: 'Glissière', duration: 0.5, tracks: [slide] } as AnimationClip], cameras: [] },
}));
const done = <T,>(result: T | { readonly refusal: string }) => {
  if (typeof result === 'object' && result !== null && 'refusal' in result) throw new Error(result.refusal);
  return result;
};
const when = (current: Room, key = 'a'): Rule => ({ conditions: [{ source: ruleSources(current).find(item => item.key === key)! }], steps: [{ action: stackAction }] });
const lamp = (on: boolean): StackStep => ({ do: 'set', entity: 'lampe', input: 'in', on });
const led = (on: boolean): StackStep => ({ do: 'set', entity: 'voyant', input: 'in', on });
const wait = (seconds: number): StackStep => ({ do: 'wait', seconds });
const count: StackStep = { do: 'pulse', entity: 'total', input: 'up' };
/** Runs `seconds` of the world, in ticks. */
const run = (world: World, seconds: number) => ticks(world, Math.round(seconds / TICK));
const play = (current: Room) => new World(roomSchema.parse(current));

test('une suite devient une séquence d’« Animer » : une piste de signal par entrée, un bloc de lecture en coulisses, la règle qui la lance', () => {
  const current = room();
  const stack: Stack = { label: 'Suite 1', steps: [lamp(true), wait(0.5), led(true), wait(0.5), lamp(false)] };
  const result = done(writeStack(current, when(current), stack));
  expect(result.text).toBe('Quand « Interrupteur » est actif : Lancer la suite « Suite 1 » — allumer « Lampe », attendre 0,5 s, allumer « Voyant », attendre 0,5 s, éteindre « Lampe » (bloc ajouté en coulisses : « Contrôle · Suite 1 »). La suite est une séquence d’« Animer », portée par 2 autres blocs en coulisses. Ctrl+Z pour revenir.');
  // The format did not change: the room is an ordinary room.
  const valid = roomSchema.parse(result.room);
  const clip = valid.animations!.clips.find(item => item.id === 'suite-1')!;
  expect(clip).toMatchObject({ label: 'Suite 1', duration: 1, loop: 'none', end: 'hold', autoplay: false });
  expect(clip.tracks.map(track => [track.type, track.label, track.type === 'signal' ? track.keys : undefined])).toEqual([
    ['signal', 'Lampe', [{ t: 0, v: true }, { t: 1, v: false }]],
    // Not commanded before its first step: said from the start.
    ['signal', 'Voyant', [{ t: 0, v: false }, { t: 0.5, v: true }]],
  ]);
  expect(result.made.map(entity => [entity.label, entity.backstage, entity.mechanism])).toEqual([
    ['Suite 1 · sortie 1', true, { type: 'animation-state', clip: 'suite-1', read: 'channel', channel: 'sortie-1' }],
    ['Suite 1 · sortie 2', true, { type: 'animation-state', clip: 'suite-1', read: 'channel', channel: 'sortie-2' }],
    ['Contrôle · Suite 1', true, { type: 'animation', clip: 'suite-1', mode: 'trigger' }],
  ]);
  // Nothing says « this is a stack »: it is read back from the clip and its blocks.
  expect(readStack(valid, 'suite-1')?.stack).toEqual(stack);
  expect(readStack(valid, 'glisse')).toBeUndefined();
  // Nothing of the stack looks unfinished (the counter of the room is not wired in this one).
  expect(wiringWarnings(valid).filter(warning => warning.id !== 'total')).toEqual([]);
  expect(nextStackLabel(valid)).toBe('Suite 2');

  const world = play(valid);
  run(world, 0.3);
  expect([world.active('lampe'), world.active('voyant')]).toEqual([false, false]);
  world.force('a', true);
  run(world, 0.3);
  expect([world.active('lampe'), world.active('voyant')]).toEqual([true, false]);
  run(world, 0.5);
  expect([world.active('lampe'), world.active('voyant')]).toEqual([true, true]);
  run(world, 0.5);
  // Done: what the stack left on stays on.
  expect([world.active('lampe'), world.active('voyant')]).toEqual([false, true]);
  expect(clipState(world, 'suite-1').status).toBe('done');
  run(world, 1);
  expect(world.active('voyant')).toBe(true);
  // Started again, it runs from its first step.
  world.force('a', false); run(world, 0.1);
  world.force('a', true); run(world, 0.2);
  expect([world.active('lampe'), world.active('voyant')]).toEqual([true, false]);
});

test('les règles se relisent : la suite dans la phrase qui la lance, et chaque commande dite par la suite', () => {
  const current = room();
  const result = done(writeStack(current, when(current), { label: 'Accueil', steps: [lamp(true), wait(2), count], repeat: 3 }));
  const sentences = ruleSentences(result.room).flatMap(group => group.sentences);
  expect(sentences.map(sentence => [sentence.text, sentence.stack])).toEqual([
    ['Quand « Interrupteur » est actif : Lancer la suite « Accueil » — allumer « Lampe », attendre 2 s, compter +1 dans « Total » (3 fois)', 'accueil'],
    // A wire into a logic block is read inside the sentence it serves: the counter is said by the stack.
    ['Quand la suite « Accueil » le demande : Allumer « Lampe »', 'accueil'],
  ]);
  // A command of a stack moves to an input held the same way only.
  expect(retargets(result.room, { to: 'lampe', input: 'in' }).map(action => action.key)).toEqual(['voyant/in']);
  expect(stackText(result.room, { steps: [{ do: 'wait-signal', entity: 'b', value: false }, { do: 'play', clip: 'glisse' }, { do: 'wait-clip', clip: 'glisse' }, { do: 'sound', cue: 'door-open' }], repeat: 'forever' }))
    .toBe('attendre que « Second interrupteur » soit inactif, lancer « Glissière » (animation), attendre la fin de « Glissière » (animation), jouer le son « porte qui s’ouvre » (sans fin)');
});

test('la relecture rend les étapes écrites, quelles qu’elles soient', () => {
  const current = room();
  const stacks: Stack[] = [
    { label: 'A', steps: [count, count, count] },
    { label: 'B', steps: [count, wait(1), count, lamp(true), wait(0.05), lamp(false), wait(3)] },
    { label: 'C', steps: [{ do: 'play', clip: 'glisse' }, { do: 'wait-clip', clip: 'glisse' }, lamp(true), { do: 'wait-signal', entity: 'b', value: true }, lamp(false), { do: 'sound', cue: 'success' }] },
    { label: 'D', steps: [wait(1), { do: 'sound', cue: 'click' }, { do: 'wait-signal', entity: 'b', value: false }, wait(2), led(true), { do: 'stop', clip: 'glisse' }], repeat: 'forever' },
    { label: 'E', steps: [lamp(true), led(true), wait(0.2), lamp(false), led(false), wait(0.2)], repeat: 5 },
    { label: 'F', steps: [{ do: 'wait-signal', entity: 'b', value: true }, { do: 'wait-clip', clip: 'glisse' }, count, { do: 'play', clip: 'glisse' }] },
  ];
  for (const stack of stacks) {
    const result = done(writeStack(current, when(current), stack));
    const valid = roomSchema.parse(result.room);
    const id = valid.animations!.clips.at(-1)!.id;
    expect(readStack(valid, id)?.stack, stack.label).toEqual(stack);
  }
  // Two short yeses on one input are kept apart; an animation is awaited once it has started.
  expect(stackTimeline([count, count]).channels[0]!.keys).toEqual([{ t: 0, v: true }, { t: 0.2, v: false }, { t: 0.3, v: true }, { t: 0.5, v: false }]);
  expect(stackTimeline([{ do: 'play', clip: 'glisse' }, { do: 'wait-clip', clip: 'glisse' }, lamp(true)])).toMatchObject({ events: [{ t: 0, do: 'play' }, { t: STACK.step, do: 'wait-clip' }], channels: [{ keys: [{ t: 0, v: false }, { t: 0.1, v: true }] }] });
  // A step that changes nothing is not kept, the clip is the same: « éteindre » first, where nothing was on.
  const first = done(writeStack(current, when(current), { label: 'G', steps: [lamp(false), wait(1), lamp(true)] }));
  expect(readStack(first.room, 'g')?.stack.steps).toEqual([wait(1), lamp(true)]);
});

test('en jeu : compter, attendre un signal, attendre une animation, répéter', () => {
  const current = room();
  const counted = done(writeStack(current, when(current), { label: 'Trois', steps: [count, count, wait(0.5)], repeat: 2 }));
  let world = play(counted.room);
  world.force('a', true);
  run(world, 0.2);
  expect(world.signalValue('total')).toBe(1);
  run(world, 0.25);
  expect(world.signalValue('total')).toBe(2);
  run(world, 3);
  // Two short yeses per turn, two turns.
  expect(world.signalValue('total')).toBe(4);
  expect(clipState(world, 'trois').status).toBe('done');

  const gated = done(writeStack(current, when(current), { label: 'Porte', steps: [lamp(true), { do: 'wait-signal', entity: 'b', value: true }, lamp(false), { do: 'play', clip: 'glisse' }, { do: 'wait-clip', clip: 'glisse' }, led(true)] }));
  world = play(gated.room);
  world.force('a', true);
  run(world, 2);
  // Held at the wait: the lamp stays on as long as the second switch is off.
  expect([world.active('lampe'), world.active('voyant'), clipState(world, 'porte').status]).toEqual([true, false, 'playing']);
  world.force('b', true);
  run(world, 0.2);
  expect([world.active('lampe'), world.active('voyant'), clipState(world, 'glisse').status]).toEqual([false, false, 'playing']);
  run(world, 0.8);
  expect([world.active('voyant'), clipState(world, 'glisse').status, clipState(world, 'porte').status]).toEqual([true, 'done', 'done']);

  // A stack that repeats starts each turn from scratch, and the text says so.
  const blink = done(writeStack(current, when(current), { label: 'Tours', steps: [wait(0.3), lamp(true), wait(0.3)], repeat: 'forever' }));
  expect(blink.text).toContain('Chaque tour repart du début : « Lampe » est relâché jusqu’à l’étape qui le commande de nouveau');
  world = play(blink.room);
  world.force('a', true);
  const seen: boolean[] = [];
  for (let index = 0; index < 60; index++) { ticks(world, 1); seen.push(world.active('lampe')); }
  expect(seen.filter(Boolean).length).toBeGreaterThan(20);
  expect(seen.filter(value => !value).length).toBeGreaterThan(20);
});

test('une entrée déjà commandée : la suite s’y ajoute par une porte OU, et se retire sans rien casser', () => {
  const current = room([{ from: 'b', to: 'lampe', input: 'in' }]);
  expect(stackOptions(current).filter(option => option.taken).map(option => [option.label, option.taken])).toEqual([['Allumer « Lampe »', 'Second interrupteur'], ['Éteindre « Lampe »', 'Second interrupteur']]);
  const result = done(writeStack(current, when(current), { label: 'Suite 1', steps: [lamp(true), wait(0.4), lamp(false)] }));
  expect(result.text).toContain('« Lampe » était déjà commandé : la suite s’y ajoute (l’un OU l’autre)');
  expect(ruleSentences(result.room).flatMap(group => group.sentences).map(sentence => sentence.text)).toContain('Quand « Second interrupteur » est actif ou la suite « Suite 1 » le demande : Allumer « Lampe »');
  expect(readStack(result.room, 'suite-1')?.stack.steps).toEqual([lamp(true), wait(0.4), lamp(false)]);
  const world = play(result.room);
  world.force('a', true); run(world, 0.2);
  expect(world.active('lampe')).toBe(true);
  run(world, 0.5);
  expect(world.active('lampe')).toBe(false);
  world.force('b', true); run(world, 0.1);
  expect(world.active('lampe')).toBe(true);
  // Without the stack the second switch commands the lamp as before.
  const without = removeStack(result.room, 'suite-1');
  expect(roomSchema.parse(without.room).links).toEqual(current.links);
  expect(without.room.entities.map(entity => entity.id)).toEqual(current.entities.map(entity => entity.id));
  expect(without.room.animations!.clips.map(clip => clip.id)).toEqual(['glisse']);
});

test('modifier une suite : le même clip, la même règle ; les blocs de lecture suivent les entrées commandées', () => {
  const current = room();
  const written = done(writeStack(current, when(current), { label: 'Suite 1', steps: [lamp(true), wait(1), led(true)] }));
  const controller = written.focus;
  const changed = done(rewriteStack(written.room, 'suite-1', { label: 'Accueil', steps: [lamp(true), wait(0.5), count, lamp(false)], repeat: 2 }));
  // Steps of one instant are told in one order — objects in the order the stack first names them, then the rest: the clip is the same.
  expect(changed.text).toBe('Suite « Accueil » modifiée — allumer « Lampe », attendre 0,5 s, éteindre « Lampe », compter +1 dans « Total » (2 fois). Ctrl+Z pour revenir.');
  const valid = roomSchema.parse(changed.room);
  // The reading block of the lamp is kept, the one of « Voyant » went, one was made for the counter.
  expect(changed.removed.map(entity => entity.id)).toEqual([written.made[1]!.id]);
  expect(changed.made.map(entity => entity.label)).toEqual(['Accueil · sortie 2']);
  expect(valid.entities.filter(entity => entity.backstage).map(entity => entity.label).sort()).toEqual(['Accueil · sortie 1', 'Accueil · sortie 2', 'Contrôle · Accueil']);
  expect(valid.links.some(link => link.to === 'voyant')).toBe(false);
  expect(valid.links.some(link => link.from === 'a' && link.to === controller && link.input === 'start')).toBe(true);
  expect(readStack(valid, 'suite-1')?.stack).toEqual({ label: 'Accueil', steps: [lamp(true), wait(0.5), lamp(false), count], repeat: 2 });
  expect(valid.animations!.clips.find(clip => clip.id === 'suite-1')).toMatchObject({ loop: 'loop', repeat: 2 });
  // Changed by hand in « Animer » so that no steps give it: a sequence again, and « Automatiser » says so.
  const tuned = { ...valid, animations: { ...valid.animations!, clips: valid.animations!.clips.map(clip => (clip.id === 'suite-1' ? { ...clip, speed: 2 } : clip)) } };
  expect(readStack(tuned, 'suite-1')).toBeUndefined();
  expect(rewriteStack(tuned, 'suite-1', { label: 'X', steps: [lamp(true)] })).toEqual({ refusal: 'Cette suite a été changée dans « Animer » : c’est désormais une séquence, qui se règle là-bas.' });
  expect(ruleSentences(tuned).flatMap(group => group.sentences).map(sentence => sentence.text).sort()).toEqual(['Quand « Accueil · sortie 1 » est actif : Allumer « Lampe »', 'Quand « Interrupteur » est actif : Lancer « Accueil » (séquence)']);
});

test('supprimer : la règle qui lance la suite l’emporte ; la règle d’une commande la retire de la suite', () => {
  const current = room();
  const written = done(writeStack(current, when(current), { label: 'Suite 1', steps: [lamp(true), wait(1), led(true)] }));
  const start = done(deleteRule(written.room, { to: written.focus, input: 'start' }));
  expect(start.text).toBe('Règle supprimée — Quand « Interrupteur » est actif : Lancer la suite « Suite 1 » — allumer « Lampe », attendre 1 s, allumer « Voyant » ; la suite « Suite 1 » est retirée avec ses 3 blocs en coulisses. Ctrl+Z pour revenir.');
  expect(roomSchema.parse(start.room)).toEqual(current);

  const one = done(deleteRule(written.room, { to: 'voyant', input: 'in' }));
  expect(one.text).toContain('la suite « Suite 1 » ne commande plus cette entrée');
  const valid = roomSchema.parse(one.room);
  expect(readStack(valid, 'suite-1')?.stack.steps).toEqual([lamp(true), wait(1)]);
  expect(valid.entities.filter(entity => entity.backstage).map(entity => entity.label).sort()).toEqual(['Contrôle · Suite 1', 'Suite 1 · sortie 1']);
  // The only action of a stack is not deleted from under it.
  expect(deleteRule(one.room, { to: 'lampe', input: 'in' })).toEqual({ refusal: 'Cette règle porte la seule action de la suite « Suite 1 » : supprimez plutôt la règle qui lance la suite, ou modifiez la suite.' });
  // A stack something else still reads stays when its rule goes.
  const read = roomSchema.parse({ ...written.room, entities: [...written.room.entities, { ...logic('fin', { type: 'animation-state', clip: 'suite-1', read: 'done' }), backstage: true }] });
  const kept = done(deleteRule(read, { to: written.focus, input: 'start' }));
  expect(kept.text).toContain('la suite « Suite 1 » reste');
  expect(readStack(kept.room, 'suite-1')).toBeDefined();
});

test('ce qu’une suite refuse, dit avant d’écrire', () => {
  const current = room();
  const refused = (stack: Stack) => stackIssue(current, stack);
  expect(refused({ label: 'S', steps: [wait(1)] })).toBe('Une suite fait au moins une chose : ajoutez une action (allumer, ouvrir, lancer une animation, jouer un son…).');
  expect(refused({ label: ' ', steps: [lamp(true)] })).toBe('Donnez un nom à la suite (60 caractères au plus).');
  expect(refused({ label: 'S', steps: [lamp(true), wait(0)] })).toBe('« Attendre » : de 0,05 à 300 secondes.');
  expect(refused({ label: 'S', steps: [lamp(true)], repeat: 200 })).toBe('« Répéter » : de 2 à 99 fois, ou sans fin.');
  expect(refused({ label: 'S', steps: [{ do: 'set', entity: 'total', input: 'up', on: true }] })).toBe('Une étape commande une entrée qu’une suite ne sait pas tenir : choisissez l’action dans la liste.');
  expect(refused({ label: 'S', steps: [{ do: 'play', clip: 'absente' }] })).toBe('Une étape nomme une animation qui n’existe plus : choisissez-en une autre, ou retirez-la.');
  expect(refused({ label: 'S', steps: Array.from({ length: 25 }, () => lamp(true)) })).toContain('au plus 24 étapes');
  expect(refused({ label: 'S', steps: [lamp(true), wait(300), wait(300), wait(1)] })).toBe('Une suite dure au plus 600 secondes en tout (les attentes d’un signal ou d’une animation ne comptent pas).');
  // The list of the editor: waits first, then objects (a held input gives two choices), memories, animations, sounds.
  expect(stackOptions(current).slice(0, 12).map(option => [option.group, option.label])).toEqual([
    ['wait', 'Attendre… (secondes)'], ['wait', 'Attendre que…'], ['wait', 'Attendre la fin de « Glissière » (animation)'],
    ['object', 'Allumer « Lampe »'], ['object', 'Éteindre « Lampe »'], ['object', 'Allumer « Voyant »'], ['object', 'Éteindre « Voyant »'],
    ['logic', 'Compter +1 dans « Total »'], ['logic', 'Compter −1 dans « Total »'], ['logic', 'Remettre « Total » à son minimum'],
    ['animation', 'Lancer « Glissière » (animation)'], ['animation', 'Arrêter « Glissière » (animation)'],
  ]);
  // A number commands by its value: it starts nothing.
  expect(writeStack(current, { conditions: [{ source: ruleSources(current).find(item => item.key === 'total')! }], steps: [{ action: stackAction }] }, { label: 'S', steps: [lamp(true)] })).toHaveProperty('refusal');
});

test('scène « suites » : le sas s’ouvre puis se referme seul, la balise fait trois tours comptés, et le niveau dit qu’il est fini', () => {
  const scene = stackLabRoom();
  // The scene is plain data: it is exactly what the writing gives, block for block and key for key.
  const backstage = ['or-1', 'or-2', 'or-3', 'or-4', 'controle-sas', 'controle-clignotant'];
  const empty = roomSchema.parse({
    ...scene,
    animations: { clips: [], cameras: [] },
    entities: scene.entities.filter(entity => !backstage.includes(entity.id)),
    links: scene.links.filter(link => !backstage.includes(link.from) && !backstage.includes(link.to)),
  });
  const set = (entity: string, on: boolean): StackStep => ({ do: 'set', entity, input: 'in', on });
  const wait = (seconds: number): StackStep => ({ do: 'wait', seconds });
  const hall = done(writeStack(empty, when(empty, 'hall-switch'), {
    label: 'Sas', steps: [set('hall-lamp', true), wait(1), set('hall-door', true), wait(3), set('hall-door', false), wait(0.5), set('hall-lamp', false)],
  })).room;
  const written = done(writeStack(hall, when(hall, 'beacon-switch'), {
    label: 'Clignotant', steps: [set('beacon', true), wait(0.4), set('beacon', false), { do: 'pulse', entity: 'turns', input: 'up' }, wait(0.4)], repeat: 3,
  })).room;
  expect(roomSchema.parse(written)).toEqual(scene);
  // Both read back as stacks, and nothing looks unfinished.
  expect(readStack(scene, 'sas')?.stack.steps).toHaveLength(7);
  expect(readStack(scene, 'clignotant')?.stack).toMatchObject({ label: 'Clignotant', repeat: 3 });
  expect(wiringWarnings(scene)).toEqual([]);
  expect(ruleSentences(scene).flatMap(group => group.sentences).map(sentence => sentence.text)).toContain(
    'Quand « Interrupteur du sas » est actif : Lancer la suite « Sas » — allumer « Voyant du sas », attendre 1 s, ouvrir « Porte du sas », attendre 3 s, fermer « Porte du sas », attendre 0,5 s, éteindre « Voyant du sas »');
  const world = new World(roomSchema.parse(withLabObjectives('suites', scene)));
  const on = (id: string) => world.signalValue(id) === true || world.active(id);
  world.force('hall-switch', true);
  run(world, 0.5);
  expect([on('hall-lamp'), world.active('hall-door')]).toEqual([true, false]);
  run(world, 1);
  expect([on('hall-lamp'), world.active('hall-door')]).toEqual([true, true]);
  run(world, 2.7);
  // The door is shut, the lamp goes off half a second later.
  expect([on('hall-lamp'), world.active('hall-door')]).toEqual([true, false]);
  run(world, 0.6);
  expect([on('hall-lamp'), world.active('hall-door')]).toEqual([false, false]);
  world.force('beacon-switch', true);
  run(world, 1.8);
  expect([world.signalValue('turns'), on('turns-lamp')]).toEqual([2, false]);
  run(world, 1);
  expect([world.signalValue('turns'), on('turns-lamp'), on('beacon')]).toEqual([3, true, false]);
  expect(world.objectiveProgress?.complete).toBe(true);
});
