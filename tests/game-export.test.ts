import { describe, expect, it } from 'vitest';
import { findLabScene, labCatalog } from './fixtures/scenes/catalog';
import { niveau2Room } from '../src/content/maps/niveau-2';
import { type Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { gameTerminals } from '../src/content/terminals';
import { describeGameLevel, gameLevel } from '../src/content/game-export';
import { trajectory } from '../src/core/benchmark-scenarios';
import { simulateTick } from '../src/runtime/replay';
import { World } from '../src/runtime/world';
import { loadLabScenes } from './lab-scenes';

const load = async (key: string) => roomSchema.parse(await findLabScene(key)!.load());

/** Numbers within 1e-9 (the float noise the export rounds away), everything else equal. */
function expectClose(actual: unknown, expected: unknown, path = '') {
  if (typeof expected === 'number') return expect(Math.abs((actual as number) - expected), path).toBeLessThanOrEqual(1e-9 * Math.max(1, Math.abs(expected)));
  if (Array.isArray(expected)) {
    expect((actual as unknown[]).length, path).toBe(expected.length);
    return expected.forEach((item, index) => expectClose((actual as unknown[])[index], item, `${path}[${index}]`));
  }
  if (expected && typeof expected === 'object') {
    const keys = (value: object) => Object.keys(value).filter(key => (value as Record<string, unknown>)[key] !== undefined).sort();
    expect(keys(actual as object), path).toEqual(keys(expected));
    return keys(expected).forEach(key => expectClose((actual as Record<string, unknown>)[key], (expected as Record<string, unknown>)[key], `${path}.${key}`));
  }
  expect(actual, path).toBe(expected);
}

/** What stays out because nobody can ever reach it (docs/157): the sealed store of the validated parts of Complexe, nothing in any other scene. */
const SEALED: Readonly<Record<string, readonly string[]>> = { 'complexe-valides': ['reserve-cuve', 'reserve-fut', 'reserve-armoire'] };
const SEALED_REACTIONS = ['reserve-ouvre'];

describe('export pour le jeu : seulement ce que le niveau utilise (ADR 0097)', () => {
  it('chaque scène du catalogue se relit, en plus petit, et un second export ne retire plus rien', async () => {
    for (const scene of labCatalog) {
      const authored = roomSchema.parse(await scene.load());
      const level = gameLevel(authored);
      expect([...level.reach.entities], scene.key).toEqual(SEALED[scene.key] ?? []);
      const room = { ...authored, entities: authored.entities.filter(entity => !SEALED[scene.key]?.includes(entity.id)) };
      const read = roomSchema.parse(level.room);
      // The same objects in the same places; only names nobody sees in play may change, and the type
      // of a point of the Plan sonore, which the atelier Sons alone reads (SO-U12).
      expect(read.entities.map(entity => entity.id), scene.key).toEqual(room.entities.map(entity => entity.id));
      const strip = (entity: Room['entities'][number]) => { const copy: Record<string, unknown> = { ...entity, label: undefined, soundPurpose: undefined }; if (entity.mesh) copy.mesh = { ...entity.mesh, lock: undefined }; return copy; };
      expectClose(read.entities.map(strip), room.entities.map(strip), scene.key);
      expectClose(read.links, room.links, scene.key);
      for (const [index, entity] of room.entities.entries()) {
        if (entity.mechanism || entity.inspect) expect(read.entities[index]!.label, `${scene.key} ${entity.id}`).toBe(entity.label);
      }
      expect(level.bytes.after, scene.key).toBeLessThan(JSON.stringify(roomSchema.parse(gameTerminals(room))).length);
      expect(JSON.stringify(gameLevel(read).room), scene.key).toBe(JSON.stringify(level.room));
    }
    // Every level of the Lab, exported twice: about 3 s alone, more beside the other tests.
  }, 30_000);

  it('joué côte à côte avec la salle d’origine, même parcours et mêmes E : le même monde à chaque tick', async () => {
    const rooms = await loadLabScenes();
    let pressed = 0;
    for (const [index, scene] of rooms.entries()) {
      // Its reactions are numbered in the state: the one nothing can fire is taken off the original too.
      const { reactions } = scene.room as Room;
      const original = new World(reactions ? { ...(scene.room as Room), reactions: reactions.filter(reaction => !SEALED_REACTIONS.includes(reaction.id)) } : scene.room);
      const game = new World(gameLevel(roomSchema.parse(scene.room)).room);
      const pilot = trajectory(3000 + index);
      for (let tick = 0; tick < 180; tick++) {
        const target = tick % 30 === 29 ? original.nearestInteractable() : undefined;
        // What the player is offered is the same object, under the same name.
        expect(game.nearestInteractable()?.label, `${scene.key}, tick ${tick}`).toBe(original.nearestInteractable()?.label);
        if (target) pressed++;
        const input = { drive: pilot.at(tick), actions: target ? [{ type: 'interact' as const, entity: target.id }] : [] };
        simulateTick(original, input);
        simulateTick(game, input);
        if (tick % 30 === 0 || tick === 179) expectClose(game.snapshot(), original.snapshot(), `${scene.key}, tick ${tick}`);
      }
    }
    expect(pressed).toBeGreaterThan(50);
  }, 120_000);

  it('les valeurs par défaut ne sont pas écrites : le schéma les remet à la lecture', async () => {
    const level = gameLevel(await load('anim-cinematique'));
    const text = JSON.stringify(level.room);
    expect(text).not.toContain('"autoplay":false');
    expect(text).not.toContain('"priority":0');
    expect(roomSchema.parse(level.room).animations!.clips.every(clip => clip.priority === 0)).toBe(true);
  });

  it('retire mémoires, mouvements, clips et caméras que rien ne nomme ; garde ce qui est cité ou démarre seul', async () => {
    const base = await load('mouvements');
    const motion = base.motions![0]!;
    const cinematic = await load('anim-cinematique');
    const clip = cinematic.animations!.clips[0]!;
    const room: Room = roomSchema.parse({
      ...base,
      memories: [...(base.memories ?? []), { id: 'oubliee', label: 'Oubliée', kind: 'flag' }],
      motions: [...base.motions!, { ...motion, id: 'inutile', label: 'Inutile' }],
      animations: {
        clips: [
          { ...clip, id: 'jamais-lance', label: 'Jamais lancé', autoplay: false, tracks: [] },
          { ...clip, id: 'au-demarrage', label: 'Au démarrage', autoplay: true, tracks: [] },
        ],
        cameras: [{ id: 'camera-oubliee', label: 'Caméra oubliée', position: [0, 2, 0], target: [0, 0, 0] }],
      },
      objectives: base.objectives ? { ...base.objectives, note: 'Vérifier à l’œil.' } : undefined,
    });
    const level = gameLevel(room);
    expect(level.removed).toEqual({ notes: 0, unreached: 0, memories: 1, motions: 1, clips: 1, cameras: 1, reactions: 0, tracks: 0, soundMerged: 0, soundVariants: 0, soundSettings: 0, soundFiles: 0 });
    expect(level.room.motions?.map(item => item.id)).toEqual(base.motions!.map(item => item.id));
    expect(level.room.memories?.some(item => item.id === 'oubliee') ?? false).toBe(false);
    expect(level.room.animations!.clips.map(item => item.id)).toEqual(['au-demarrage']);
    expect(level.room.objectives?.note).toBeUndefined();
    expect(describeGameLevel(level)).toMatch(/ko au lieu de .* ko ; inutilisés, retirés : 1 mémoire\(s\), 1 mouvement\(s\), 1 clip\(s\), 1 caméra\(s\)$/);
  });

  it('les salles d’animation, dont tous les clips et caméras servent, n’en perdent aucun', async () => {
    for (const key of ['anim-eclairage', 'anim-convoyeur', 'anim-cellule', 'anim-sequence', 'anim-cinematique', 'anim-enigme']) {
      const room = await load(key);
      // Clips started by a control, a reaction or another clip, never with the level.
      expect(room.animations!.clips.some(clip => !clip.autoplay), key).toBe(true);
      const level = gameLevel(room);
      expect(level.removed, key).toEqual({ notes: 0, unreached: 0, memories: 0, motions: 0, clips: 0, cameras: 0, reactions: 0, tracks: 0, soundMerged: 0, soundVariants: 0, soundSettings: 0, soundFiles: 0 });
    }
  });

  it('le profil de conception (v47) reste quand il règle les plafonds du son (audio v2, A1), part quand c’est celui par défaut', async () => {
    const base = await load('reveil');
    const room = roomSchema.parse({ ...base, settings: { ...base.settings, resources: { target: 'balanced' } } });
    const level = gameLevel(room);
    expect(level.room.settings?.resources).toEqual({ target: 'balanced' });
    const played: Record<string, unknown> = { ...level.room.settings };
    delete played.resources;
    expect(played).toEqual(Object.fromEntries(Object.entries(gameLevel(base).room.settings ?? {})));
    const usual = gameLevel(roomSchema.parse({ ...base, settings: { ...base.settings, resources: { target: 'low-spec' } } }));
    expect(JSON.stringify(usual.room)).not.toContain('"resources"');
  });

  it('les scénarios de test et les notes des terminaux ne partent pas', async () => {
    const level = gameLevel(await load('terminals'));
    expect(level.room.terminalScenarios).toBeUndefined();
    expect(JSON.stringify(level.room.terminals)).not.toMatch(/"at":|"note":/);
  });

  it('retire une réaction désactivée, une piste muette ou hors solo, les champs d’édition ; garde le nom de ce que le joueur voit', async () => {
    const base = await load('reactions');
    const room: Room = roomSchema.parse({
      ...base,
      reactions: [...base.reactions!.map(reaction => ({ ...reaction, group: 'Énigme A' })), { ...base.reactions![0]!, id: 'eteinte', label: 'Éteinte', enabled: false }],
    });
    const level = gameLevel(room);
    expect(level.removed.reactions).toBe(1);
    expect(level.room.reactions!.map(reaction => reaction.id)).toEqual(base.reactions!.map(reaction => reaction.id));
    expect(JSON.stringify(level.room)).not.toContain('"group":"Énigme A"');
    for (const [index, entity] of room.entities.entries()) {
      const label = level.room.entities[index]!.label;
      if (entity.mechanism || entity.inspect) expect(label, entity.id).toBe(entity.label);
    }
    expect(level.room.reactions!.every(reaction => reaction.label === '-')).toBe(true);

    const lit = await load('anim-eclairage');
    const clip = lit.animations!.clips.find(item => item.tracks.length >= 2)!;
    const [first, second, ...others] = clip.tracks;
    const tracked = gameLevel(roomSchema.parse({
      ...lit,
      animations: { ...lit.animations!, clips: lit.animations!.clips.map(item => item !== clip ? item : { ...clip, tracks: [{ ...first!, solo: true, group: 'Lumières', locked: true }, { ...second!, enabled: false }, ...others] }) },
    }));
    // A silenced signal track an object reads by its channel name stays (the reader needs it).
    const read = new Set(lit.entities.map(entity => (entity.mechanism as { channel?: string } | undefined)?.channel).filter(Boolean));
    const silenced = [second!, ...others];
    const stays = silenced.filter(track => track.type === 'signal' && read.has(track.channel));
    expect(stays.length).toBeGreaterThan(0);
    expect(tracked.removed.tracks).toBe(silenced.length - stays.length);
    expect(tracked.room.animations!.clips.find(item => item.id === clip.id)!.tracks.map(track => track.id)).toEqual([first!.id, ...stays.map(track => track.id)]);
    expect(JSON.stringify(tracked.room)).not.toMatch(/"group":"Lumières"|"locked":true/);
    expect(describeGameLevel(level)).toContain('1 réaction(s) désactivée(s)');
  });

  it('garde le nom d’un temps affiché à l’écran, pas celui des autres mémoires', () => {
    const memories = gameLevel(niveau2Room()).room.memories!;
    expect(memories.filter(memory => memory.label !== '-').map(memory => [memory.id, memory.label])).toEqual([['temps-restant', 'Temps restant']]);
  });

  it('le plan d’étage ne garde que les rectangles des pièces et la place des ouvertures ; murs, portes et lampes restent des objets', async () => {
    const room = await load('bureaux');
    const level = gameLevel(room);
    const plan = roomSchema.parse(level.room).floorPlan!;
    // Read by the end table (the time spent in each room) and the score boards.
    expect(plan.rooms.map(item => item.label)).toEqual(room.floorPlan!.rooms.map(item => item.label));
    expect(plan.rooms.map(item => [item.id, item.x, item.z, item.width, item.depth])).toEqual(room.floorPlan!.rooms.map(item => [item.id, item.x, item.z, item.width, item.depth]));
    expect([plan.pillars.length, plan.lamps.length, plan.partitions.length]).toEqual([0, 0, 0]);
    expect(room.floorPlan!.doors.length).toBeGreaterThan(0);
    const place = (doors: typeof plan.doors) => doors.map(({ id, x, z, kind, width, height }) => ({ id, x, z, kind, width, height }));
    expect(place(plan.doors)).toEqual(place(room.floorPlan!.doors));
    expect(level.room.entities.filter(entity => entity.structure === 'door').length).toBe(room.entities.filter(entity => entity.structure === 'door').length);
    // A wall says nothing to the player: its name is not written.
    expect(level.room.entities.find(entity => entity.structure === 'wall')!.label).toBe('-');
  });
});
