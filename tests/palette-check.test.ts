import { describe, expect, test } from 'vitest';
import { levelIssues, PALETTE_ISSUES } from '../src/content/level-checks';
import { LANGUAGE_COLORS } from '../src/content/light-language';
import { fixPalette, levelPalette } from '../src/content/mesh-palette';
import { offPalette, snapToPalette } from '../src/content/palette-check';
import { type Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { animatedRoom, light, prop, toggle } from './animation-helpers';

/** A fixed palette held everywhere a surface colour is written (docs/53 § 7.5 quater). */
const signal = LANGUAGE_COLORS[0]!.color;

/** The colours of the empty closed test room (walls, floor…), plus `extra` colours: a fixed palette. */
function palette(extra: string[] = []): string[] {
  const edit = fixPalette(levelPalette(roomSchema.parse(animatedRoom({ entities: [] }))));
  if (!edit.ok) throw new Error(edit.reason);
  return [...edit.palette!, ...extra];
}
const fixed = (room: Room, extra: string[] = []): Room => ({ ...room, palette: palette(extra) });

function level(): Room {
  const base = animatedRoom({
    entities: [
      prop('crate', [1, 0.2, 1], [0.4, 0.4, 0.4], true, { color: '#aa1111' }),
      prop('marker', [2, 0.2, 1], [0.4, 0.4, 0.4], false, { color: signal }),
      prop('sheet', [-1, 0.2, 1], [0.4, 0.4, 0.4], false, { surface: { material: 'concrete', tint: '#11aa11', faces: { top: { material: 'concrete', tint: '#1111aa' } } } }),
      light('lamp'),
      toggle('lever'),
    ],
    animations: {
      clips: [{
        id: 'blink', label: 'Clignote', duration: 2,
        tracks: [
          { id: 'k', type: 'keys', targets: ['crate'], property: 'material.color', keys: [{ t: 0, v: '#aa1111' }, { t: 1, v: '#cc5500' }, { t: 2, v: '#aa1111' }] },
          { id: 'b', type: 'behaviour', targets: ['lever'], property: 'material.color', behaviour: 'color-cycle', params: { a: '#ff00ff', b: '#00ffff', period: 1 } },
          { id: 'l', type: 'keys', targets: ['lamp'], property: 'light.color', keys: [{ t: 0, v: '#ff0000' }] },
        ],
      }],
    },
  });
  const room = fixed(roomSchema.parse(base), ['#336699']);
  return roomSchema.parse({
    ...room,
    reactions: [{
      id: 'r', label: 'Au départ', when: [{ on: 'level-starts' }],
      do: [{ do: 'repeat', times: 2, steps: [{ do: 'animate', entity: 'crate', tracks: [{ property: 'material.color', keys: [{ t: 0, v: '#00aa00' }] }] }, { do: 'motion', motion: 'tint', entity: 'lever' }] }],
    }],
    motions: [{ id: 'tint', label: 'Teinte', tracks: [{ property: 'material.color', keys: [{ t: 0, v: '#ffff00' }] }] }],
  });
}

describe('palette fixée tenue partout', () => {
  test('palette calculée : rien hors palette, rien à ramener (même salle)', () => {
    const room = { ...level(), palette: undefined };
    expect(offPalette(room)).toEqual([]);
    expect(snapToPalette(room).room).toBe(room);
    expect(levelIssues(room).some(issue => issue.fix === 'palette')).toBe(false);
  });

  test('hors palette : objets, teintes de face, clés et comportements de couleur, réactions imbriquées, mouvements ; jamais un témoin, une lumière, une couleur de lumière', () => {
    const uses = offPalette(level());
    const where = uses.map(use => `${use.where}:${use.id}:${use.color}:${use.manual}`);
    expect(where).toEqual(expect.arrayContaining([
      'entity:crate:#aa1111:false',
      'entity:sheet:#11aa11:false',
      'entity:sheet:#1111aa:false',
      'entity:lever:#ffcc00:true',
      'animation:blink:#aa1111:false',
      'animation:blink:#cc5500:false',
      'animation:blink:#ff00ff:true',
      'animation:blink:#00ffff:true',
      'reaction:r:#00aa00:false',
      'motion:tint:#ffff00:true',
    ]));
    expect(where.some(item => item.startsWith('entity:marker') || item.startsWith('entity:lamp') || item.includes('#ff0000'))).toBe(false);
    // The same colour twice in a clip: listed once.
    expect(where.filter(item => item === 'animation:blink:#aa1111:false')).toHaveLength(1);
    // Each nearest colour is on the palette.
    const palette = new Set(level().palette);
    expect(uses.every(use => palette.has(use.nearest))).toBe(true);
  });

  test('« Vérification » : un avertissement par place, « Sélectionner » et « Ramener » ; objet à mécanisme laissé à la main', () => {
    const issues = levelIssues(level()).filter(issue => issue.text.includes('hors de la palette fixée'));
    const crate = issues.find(issue => issue.text.startsWith('« crate »'))!;
    expect(crate).toMatchObject({ severity: 'warning', entity: 'crate', fix: 'palette' });
    const lever = issues.find(issue => issue.text.startsWith('« lever »'))!;
    expect(lever.text).toContain('peut être un indice');
    expect(lever.fix).toBeUndefined();
    expect(issues.find(issue => issue.text.startsWith('Animation « Clignote »'))).toMatchObject({ entity: 'crate', fix: 'palette' });
    expect(issues.find(issue => issue.text.startsWith('Mouvement « Teinte »'))!.fix).toBeUndefined();
    expect(issues.length).toBeLessThanOrEqual(PALETTE_ISSUES);
  });

  test('« Ramener à la palette » : la plus proche, témoins et mécanismes gardés, salle valide, une seconde fois sans effet', () => {
    const room = level();
    const { room: snapped, changed, kept } = snapToPalette(room);
    // crate, sheet (body, tint, top face), two clip keys of crate, the reaction's key.
    expect(changed).toBe(8);
    expect(kept).toBe(4);
    expect(roomSchema.safeParse(snapped).success).toBe(true);
    expect(offPalette(snapped).every(use => use.manual)).toBe(true);
    expect(offPalette(snapped)).toHaveLength(4);
    const byId = (of: Room, id: string) => of.entities.find(entity => entity.id === id)!;
    expect(byId(snapped, 'marker').color).toBe(signal);
    expect(byId(snapped, 'lever').color).toBe('#ffcc00');
    expect(byId(snapped, 'lamp')).toBe(byId(room, 'lamp'));
    expect(room.palette).toContain(byId(snapped, 'crate').color);
    // The light colour of the clip is untouched.
    expect(JSON.stringify(snapped.animations)).toContain('#ff0000');
    const again = snapToPalette(snapped);
    expect(again.changed).toBe(0);
    expect(again.room).toBe(snapped);
  });

  test('beaucoup de places : les premières, puis une ligne qui compte le reste', () => {
    const many = Array.from({ length: 20 }, (_, index) => prop(`p${index}`, [index * 0.1 - 1, 0.2, -2], [0.05, 0.05, 0.05], false, { color: `#${(0x800000 + index * 0x0a).toString(16)}` }));
    const room = fixed(roomSchema.parse(animatedRoom({ entities: [] })), ['#336699']);
    const crowded = roomSchema.parse({ ...room, entities: [...room.entities, ...many] });
    const issues = levelIssues(crowded).filter(issue => issue.fix === 'palette');
    expect(issues).toHaveLength(PALETTE_ISSUES);
    expect(issues.at(-1)!.text).toContain(`Et ${20 - (PALETTE_ISSUES - 1)} autre(s)`);
  });

  test('au hasard (graine fixe) : 200 salles, après « Ramener » seules les couleurs à mécanisme restent hors palette, salle valide, sans effet la seconde fois', () => {
    let seed = 4242;
    const next = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    const colour = () => (next() < 0.1 ? LANGUAGE_COLORS[Math.floor(next() * LANGUAGE_COLORS.length)]!.color : `#${Math.floor(next() * 0xffffff).toString(16).padStart(6, '0')}`);
    const base = roomSchema.parse(animatedRoom({ entities: [] }));
    for (let round = 0; round < 200; round++) {
      const entities = Array.from({ length: 1 + Math.floor(next() * 6) }, (_, index) => {
        const kind = next();
        const id = `e${index}`;
        if (kind < 0.2) return toggle(id, [index * 0.5 - 2, 0.5, 2]);
        if (kind < 0.3) return light(id, [index * 0.5 - 2, 2.5, 0]);
        return prop(id, [index * 0.5 - 2, 0.2, -2], [0.3, 0.3, 0.3], false, { color: colour(), ...(next() < 0.4 ? { surface: { material: 'concrete', tint: colour() } } : {}) });
      });
      const keys = Array.from({ length: 1 + Math.floor(next() * 3) }, (_, index) => ({ t: index * 0.5, v: colour() }));
      const room = roomSchema.parse({
        ...base,
        entities: [...base.entities, ...entities],
        palette: Array.from({ length: 1 + Math.floor(next() * 6) }, colour).filter((item, index, all) => all.indexOf(item) === index),
        animations: { clips: [{ id: 'c', label: 'C', duration: 2, tracks: [{ id: 't', type: 'keys', targets: [entities[0]!.id], property: 'material.color', keys }] }] },
      });
      const { room: snapped } = snapToPalette(room);
      expect(roomSchema.safeParse(snapped).success, `tour ${round}`).toBe(true);
      expect(offPalette(snapped).every(use => use.manual), `tour ${round}`).toBe(true);
      expect(snapToPalette(snapped).room, `tour ${round}`).toBe(snapped);
    }
  });
});
