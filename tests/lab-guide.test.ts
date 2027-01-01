import { expect, it } from 'vitest';
import { chapterOf, LAB_GUIDE, type GuideAtelier } from '../src/content/lab-guide';

it('chaque onglet du Lab a son chapitre, son rôle et ses raccourcis', () => {
  const ateliers: GuideAtelier[] = ['construire', 'animer', 'personnages', 'orchestrer', 'zia', 'meshs', 'sons'];
  expect(LAB_GUIDE.filter(chapter => chapter.role).map(chapter => chapter.atelier)).toEqual(ateliers);
  for (const name of ateliers) expect(chapterOf(name).keys?.length, name).toBeGreaterThan(2);
});

it('les étapes ont un nom unique et un texte court', () => {
  const names = LAB_GUIDE.flatMap(chapter => chapter.steps.map(step => `${chapter.id}/${step.id}`));
  expect(new Set(names).size).toBe(names.length);
  for (const chapter of LAB_GUIDE) for (const step of chapter.steps) expect(step.text.length, `${chapter.id}/${step.id}`).toBeLessThan(330);
});
