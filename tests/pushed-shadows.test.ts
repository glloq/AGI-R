import { expect, it } from 'vitest';
import { PushedShadows } from '../src/rendering/pushed-shadows';

it('pendant une poussée, les cartes d’ombre se redessinent au plus 5 fois par seconde, et exactes à l’arrêt', () => {
  const shadows = new PushedShadows();
  expect(shadows.due(0, false)).toEqual({ redraw: false, waiting: false });
  // 3 s of pushing at 30 frames a second: the first frame redraws, then one every 0.2 s.
  let redraws = 0;
  let frame = 0;
  for (; frame < 90; frame++) {
    shadows.slid();
    const { redraw, waiting } = shadows.due(frame / 30, false);
    if (redraw) redraws++;
    else expect(waiting).toBe(true);
  }
  expect(redraws).toBe(15);
  // The block stops: the next frame redraws it where it rests, then nothing is owed.
  expect(shadows.due(frame / 30, false)).toEqual({ redraw: true, waiting: false });
  expect(shadows.due((frame + 1) / 30, false)).toEqual({ redraw: false, waiting: false });
});

it('un redessin déjà prévu dans l’image solde la dette du bloc poussé', () => {
  const shadows = new PushedShadows();
  shadows.slid();
  expect(shadows.due(0, false).redraw).toBe(true);
  shadows.slid();
  expect(shadows.due(0.05, true)).toEqual({ redraw: true, waiting: false });
  shadows.slid();
  expect(shadows.due(0.1, false)).toEqual({ redraw: false, waiting: true });
});
