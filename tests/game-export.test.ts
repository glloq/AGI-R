import { describe, expect, it } from 'vitest';
import { findLabScene, labCatalog } from '../src/content/lab-catalog';
import { roomSchema, type Room } from '../src/content/room';
import { gameTerminals } from '../src/content/terminals';
import { describeGameLevel, gameLevel } from '../src/content/game-export';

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

describe('export pour le jeu : seulement ce que le niveau utilise (ADR 0092)', () => {
  it('chaque scène du catalogue se relit à l’identique, en plus petit', async () => {
    for (const scene of labCatalog) {
      const room = roomSchema.parse(await scene.load());
      const level = gameLevel(room);
      const reference = roomSchema.parse(gameTerminals(room));
      if (reference.objectives) delete reference.objectives.note;
      for (const clip of reference.animations?.clips ?? []) delete clip.folder;
      expectClose(roomSchema.parse(level.room), reference, scene.key);
      expect(level.bytes.after, scene.key).toBeLessThan(JSON.stringify(reference).length);
      // Exported again: nothing more to take out.
      expect(JSON.stringify(gameLevel(roomSchema.parse(level.room)).room), scene.key).toBe(JSON.stringify(level.room));
    }
  });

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
    expect(level.removed).toEqual({ memories: 1, motions: 1, clips: 1, cameras: 1 });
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
      expect(level.removed, key).toEqual({ memories: 0, motions: 0, clips: 0, cameras: 0 });
    }
  });

  it('les scénarios de test et les notes des terminaux ne partent pas', async () => {
    const level = gameLevel(await load('terminals'));
    expect(level.room.terminalScenarios).toBeUndefined();
    expect(JSON.stringify(level.room.terminals)).not.toMatch(/"at":|"note":/);
  });
});
