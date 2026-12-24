import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { musicOf, readMidi } from '../src/apps/sound-editor/midi-file';
import { MUSIC_STYLE_IDS } from '../src/apps/sound-editor/music-styles';
import { musicSchema } from '../src/content/music';

const root = 'tools/music-midi/catalogue';
const names = readdirSync(root, { recursive: true, encoding: 'utf8' });

test('le catalogue MIDI référence chaque fichier une seule fois et le Lab peut tous les importer', () => {
  const catalogue = JSON.parse(readFileSync(join(root, 'catalogue.json'), 'utf8')) as {
    morceaux: { id: string; fichier: string; octets: number; styleLab: string }[];
  };
  expect(catalogue.morceaux.map(entry => entry.fichier).sort()).toEqual(names.filter(name => name.endsWith('.mid')).sort());
  expect(new Set(catalogue.morceaux.map(entry => entry.id)).size).toBe(catalogue.morceaux.length);
  for (const entry of catalogue.morceaux) {
    const bytes = readFileSync(join(root, entry.fichier));
    expect(bytes.length, entry.fichier).toBe(entry.octets);
    const style = MUSIC_STYLE_IDS.find(id => id === entry.styleLab);
    expect(style, entry.fichier).toBeDefined();
    const score = musicOf(readMidi(bytes), undefined, style);
    expect(musicSchema.safeParse(score).success, entry.fichier).toBe(true);
  }
});

test('les arrangements natifs du catalogue conservent des pistes lisibles par le jeu', () => {
  for (const name of names.filter(entry => entry.endsWith('/scores-agir.json'))) {
    const scores = JSON.parse(readFileSync(join(root, name), 'utf8')) as { id: string; music: unknown }[];
    for (const score of scores) expect(musicSchema.safeParse(score.music).success, `${name} : ${score.id}`).toBe(true);
  }
});
