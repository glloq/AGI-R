import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { musicOf, readMidi } from '../src/apps/sound-editor/midi-file';
import { MUSIC_STYLE_IDS } from '../src/apps/sound-editor/music-styles';
import { TUNES, tuneMusic } from '../src/apps/sound-editor/music-library';
import { musicSchema, type Music } from '../src/content/music';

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

test('une musique prête reprend l’arrangement de son auteur, à la note près', () => {
  const scores = new Map(names.filter(entry => entry.endsWith('/scores-agir.json'))
    .flatMap(name => JSON.parse(readFileSync(join(root, name), 'utf8')) as { id: string; music: Music }[]).map(score => [score.id, score.music]));
  let compared = 0;
  for (const tune of TUNES) {
    const music = musicSchema.parse(tuneMusic(tune, readFileSync(join(root, tune.fichier))));
    expect(music.title).toBe(tune.titre);
    expect(music.loop, tune.id).toBe(tune.lecture === 'boucle' ? true : undefined);
    expect(tune.arrangement?.length ?? music.tracks.length, tune.id).toBe(music.tracks.length);
    const score = scores.get(tune.id);
    if (!score) continue;
    expect(music, tune.id).toMatchObject({ ...score, title: tune.titre });
    compared++;
  }
  expect(compared).toBe(100);
});

test('chaque musique prête a un titre à elle et une ambiance d’un seul usage', () => {
  expect(new Set(TUNES.map(tune => tune.titre)).size).toBe(TUNES.length);
  const uses = new Map<string, string>();
  for (const { id, ambiance, lecture } of TUNES) {
    expect(ambiance, id).toBeTruthy();
    expect(uses.get(ambiance) ?? lecture, `${id} : ${ambiance}`).toBe(lecture);
    uses.set(ambiance, lecture);
  }
});

test('la liste du Lab contient tous les fichiers MIDI du dépôt', () => {
  const tracked = execFileSync('git', ['ls-files', '-z', '--', '*.mid', '*.midi', '*.MID', '*.MIDI'], { encoding: 'utf8' }).split('\0').filter(Boolean);
  expect(tracked.length).toBeGreaterThan(0);
  expect(TUNES.map(tune => `${root}/${tune.fichier}`).sort()).toEqual([...new Set(tracked)].sort());
});
