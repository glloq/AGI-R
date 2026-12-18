import { expect, test } from 'vitest';
import { hairPose } from '../src/rendering/console/cast-painter';
import { FaceMotion } from '../src/runtime/face-motion';

test('IA-5 : la moustache prend la pose de l’émotion montrée (banc V18) ; le Chef garde les pointes vers le bas', () => {
  expect(hairPose('noir', 'neutral').every(value => value === 0)).toBe(true);
  const happy = hairPose('noir', 'happy'), angry = hairPose('noir', 'angry'), sad = hairPose('noir', 'sad');
  expect(angry).not.toEqual(happy);
  expect(angry[10]).toBeGreaterThan(0); // the ruffle of anger
  for (const face of ['happy', 'proud', 'angry', 'sad', 'surprised', 'mischief', 'sleepy'] as const) expect(hairPose('noir', face)[2]).toBeGreaterThanOrEqual(-0.25);
  expect(sad[2]).toBeGreaterThan(happy[2]!); // sadder, droopier ends
  // The others lift their tips when happy.
  expect(hairPose('bleu', 'happy')[2]).toBeLessThan(-0.5);
});

test('IA-5 : une image du visage nomme les expressions en fondu, pour les moustaches', () => {
  const motion = new FaceMotion();
  motion.show('happy', 0);
  expect(motion.frame(1).faces).toEqual([{ face: 'happy', alpha: 1 }]);
  motion.show('angry', 2);
  const middle = motion.frame(2.2).faces!;
  expect(middle.map(item => item.face)).toEqual(['happy', 'angry']);
  expect(middle[0]!.alpha + middle[1]!.alpha).toBeCloseTo(1, 5);
  expect(motion.frame(4).faces).toEqual([{ face: 'angry', alpha: 1 }]);
});
