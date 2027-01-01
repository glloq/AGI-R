// Complexe, the arms and legs in a gesture of R-01 (docs/202, greg 2026-12-27): CLERK stamps its
// file, R-01 bends its knees then throws both arms up. In the tall tank and standing; compact, it
// only looks up. Lab: « Animer » › Robot › Gestes de R-01, « Dossier tamponné ».
import type { ComplexePart } from '../../../../src/content/maps/complexe/commun';
import { CLERK_TEST } from './99-clerk';

export const GESTURE_TEST = { gesture: 'dossier-tamponne', reaction: 'dossier-tamponne-geste' } as const;

const UP = { leftRaise: 165, rightRaise: 165, leftHand: 60, rightHand: 60, headPitch: 15 } as const;

export default {
  reactions: [{ id: GESTURE_TEST.reaction, label: 'R-01 : dossier tamponné', when: [{ on: 'clerk', entity: CLERK_TEST.clerk, event: 'stamps' }], do: [{ do: 'robot', action: { do: 'gesture', gesture: GESTURE_TEST.gesture } }] }],
  animations: { gestures: [{ id: GESTURE_TEST.gesture, label: 'Dossier tamponné', keys: [{ t: 0 }, { t: 0.4, knees: 60 }, { t: 0.8, ...UP }, { t: 1.8, ...UP }, { t: 2.5 }] }] },
} satisfies ComplexePart;
