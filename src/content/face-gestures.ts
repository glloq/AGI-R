import type { FaceId } from './console-faces';
import type { ExpressionId, GestureId } from './gesture-ids';

export type { ExpressionId, GestureId };

/**
 * Gestures of the console face (lot TF-2, docs/71): short sequences of expressions taken from the
 * V9D prototype (`prototype/terminal-face-v9d`), with the time to slide to each expression, the
 * time it is held and, for some, where the eyes look (x, y from -1 to 1). A gesture is chosen
 * wherever an expression is (responses, nodes, hints, reactions of the program): the screen plays
 * it from the moment it was asked, then keeps its last expression. Pure data: the faces are
 * drawn by the face motion, nothing is preloaded.
 */
export type GestureStep = readonly [face: FaceId, slide: number, hold: number, gaze?: readonly [number, number]];

export interface Gesture {
  readonly label: string;
  readonly steps: readonly GestureStep[];
}

export const faceGestures: Readonly<Record<GestureId, Gesture>> = {
  'gesture-approach': { label: 'Accueillir', steps: [['surprised', 0.2, 0.18], ['curious', 0.42, 0.7], ['friendly', 0.42, 0.6]] },
  'gesture-success': { label: 'Réussite', steps: [['surprised', 0.18, 0.1], ['happy', 0.28, 0.55], ['laugh', 0.25, 0.65], ['proud', 0.5, 0.75], ['friendly', 0.45, 0.4]] },
  'gesture-failure': { label: 'Échec', steps: [['shocked', 0.18, 0.22], ['confused', 0.42, 0.65], ['disappointed', 0.48, 0.8], ['determined', 0.45, 0.55]] },
  'gesture-wait': { label: 'S’ennuyer', steps: [['bored', 0.6, 0.45], ['sleepy', 0.55, 0.4], ['yawn', 0.55, 0.85], ['relieved', 0.55, 0.3]] },
  'gesture-scan': { label: 'Analyser', steps: [['determined', 0.26, 0.2], ['scanning', 0.4, 1.65, [-0.65, 0]], ['scanning', 0.32, 0.6, [0.65, 0]], ['thinking', 0.4, 0.7, [0.35, -0.65]], ['complete', 0.3, 0.6]] },
  'gesture-leave': { label: 'Au revoir', steps: [['concerned', 0.35, 0.35], ['sad', 0.55, 0.6], ['relieved', 0.6, 0.5]] },
  'gesture-touch': { label: 'Sursauter au contact', steps: [['shocked', 0.16, 0.17], ['suspicious', 0.4, 0.45], ['mischief', 0.5, 0.5]] },
  'gesture-lookaround': { label: 'Regarder autour', steps: [['curious', 0.42, 0.35, [-0.95, -0.4]], ['bored', 0.3, 0.5, [0.95, -0.35]], ['surprised', 0.24, 0.15, [0.6, 0.65]], ['friendly', 0.5, 0.45, [0, 0]]] },
  'gesture-eyeroll': { label: 'Lever les yeux', steps: [['bored', 0.35, 0.4], ['disappointed', 0.35, 0.35, [-0.7, -0.5]], ['bored', 0.3, 0.45, [0.65, -0.9]], ['relieved', 0.5, 0.35, [0, 0]]] },
  'gesture-laugh': { label: 'Fou rire', steps: [['mischief', 0.42, 0.3], ['happy', 0.25, 0.25], ['laugh', 0.2, 1.1], ['happy', 0.3, 0.4], ['relieved', 0.6, 0.3]] },
  'gesture-sneeze': { label: 'Éternuer', steps: [['curious', 0.35, 0.2], ['worried', 0.35, 0.3], ['bored', 0.35, 0.4], ['yawn', 0.18, 0.25], ['shocked', 0.22, 0.25], ['embarrassed', 0.5, 0.55]] },
  'gesture-yawn': { label: 'Bâiller', steps: [['sleepy', 0.45, 0.55], ['yawn', 0.7, 0.85], ['sleepy', 0.65, 0.4], ['relieved', 0.4, 0.3]] },
  'gesture-suspicious': { label: 'Se méfier', steps: [['suspicious', 0.35, 0.5, [-0.8, 0]], ['suspicious', 0.45, 0.5, [0.8, 0]], ['mischief', 0.5, 0.55, [0, 0]]] },
  'gesture-panic': { label: 'Paniquer', steps: [['surprised', 0.2, 0.22], ['worried', 0.3, 0.45, [-0.8, -0.4]], ['shocked', 0.22, 0.3, [0.8, 0.4]], ['dizzy', 0.4, 0.65], ['relieved', 0.65, 0.4]] },
  'gesture-grumpy': { label: 'S’énerver', steps: [['disappointed', 0.4, 0.45], ['angry', 0.45, 0.45], ['furious', 0.3, 0.5], ['upset', 0.35, 0.35], ['relieved', 0.7, 0.5]] },
  'gesture-flirt': { label: 'Faire le charmeur', steps: [['curious', 0.4, 0.3], ['wink', 0.35, 0.45], ['mischief', 0.45, 0.4], ['embarrassed', 0.5, 0.5]] },
  'gesture-thinking': { label: 'Chercher une idée', steps: [['curious', 0.35, 0.2], ['thinking', 0.4, 1, [0.65, -0.75]], ['loading', 0.4, 0.9], ['surprised', 0.2, 0.2], ['proud', 0.45, 0.65]] },
  'gesture-glitch': { label: 'Bug / redémarrage', steps: [['glitch', 0.15, 0.5], ['offline', 0.18, 0.25], ['offline', 0.28, 0.7], ['surprised', 0.25, 0.35], ['confused', 0.45, 0.45]] },
  'gesture-impatient': { label: 'S’impatienter', steps: [['bored', 0.42, 0.6], ['suspicious', 0.32, 0.4, [-1, 0]], ['disappointed', 0.35, 0.35, [1, 0]], ['angry', 0.4, 0.45], ['relieved', 0.55, 0.3]] },
  'gesture-shy': { label: 'Être timide', steps: [['curious', 0.35, 0.35], ['friendly', 0.4, 0.35, [0, -0.55]], ['embarrassed', 0.35, 0.8, [-0.65, 0.55]], ['friendly', 0.5, 0.4]] },
  'gesture-disgust': { label: 'Être dégoûté', steps: [['curious', 0.28, 0.25], ['disgusted', 0.34, 0.75, [-0.7, 0.3]], ['bored', 0.45, 0.4], ['relieved', 0.5, 0.3]] },
  'gesture-daydream': { label: 'Rêvasser', steps: [['relieved', 0.55, 0.35], ['friendly', 0.65, 0.85, [0.8, -0.8]], ['happy', 0.5, 0.65], ['surprised', 0.22, 0.18], ['confused', 0.5, 0.35]] },
  'gesture-exhausted': { label: 'Lutter contre le sommeil', steps: [['sleepy', 0.55, 0.5], ['yawn', 0.65, 0.65], ['sleepy', 0.55, 1.2], ['surprised', 0.2, 0.25], ['bored', 0.5, 0.35]] },
  'gesture-smug': { label: 'Frimer', steps: [['suspicious', 0.35, 0.45], ['proud', 0.45, 0.85, [0.45, -0.2]], ['wink', 0.32, 0.35], ['friendly', 0.5, 0.3]] },
  'gesture-doubleblink': { label: 'Double clignement', steps: [['bored', 0.22, 0.1], ['neutral', 0.18, 0.13], ['bored', 0.18, 0.1], ['friendly', 0.3, 0.3]] },
  'gesture-desync': { label: 'Panne : Désynchronisation', steps: [['curious', 0.4, 0.35], ['glitch', 0.4, 1.2, [-1, 0.3]], ['glitch', 0.4, 0.7, [1, -0.4]], ['confused', 0.5, 0.45], ['relieved', 0.5, 0.6]] },
  'gesture-infinite': { label: 'Panne : Boucle infinie', steps: [['thinking', 0.4, 0.4], ['thinking', 0.4, 1.5], ['panic', 0.4, 0.65], ['relieved', 0.5, 0.65]] },
  'gesture-freeze': { label: 'Panne : Freeze / déblocage', steps: [['surprised', 0.4, 0.45], ['surprised', 0.2, 2.1], ['glitch', 0.4, 0.45], ['relieved', 0.5, 0.5]] },
  'gesture-overheat': { label: 'Panne : Surchauffe', steps: [['panic', 0.5, 1.1], ['panic', 0.4, 0.6], ['sleepy', 0.5, 0.7], ['relieved', 0.65, 0.7]] },
  'gesture-memory': { label: 'Panne : Mémoire saturée', steps: [['loading', 0.4, 0.65], ['loading', 0.4, 1.3], ['error', 0.4, 0.5], ['relieved', 0.6, 0.65]] },
  'gesture-signal': { label: 'Panne : Perte de signal', steps: [['glitch', 0.4, 0.65], ['glitch', 0.4, 1.4], ['offline', 0.4, 0.55], ['offline', 0.5, 1], ['confused', 0.6, 0.6]] },
  'gesture-corrupt': { label: 'Panne : Corruption du visage', steps: [['glitch', 0.4, 1.3], ['glitch', 0.4, 0.8], ['error', 0.4, 0.6], ['offline', 0.5, 0.9], ['relieved', 0.6, 0.55]] },
  'gesture-crash': { label: 'Panne : Crash / reboot', steps: [['panic', 0.4, 0.8], ['error', 0.4, 0.75], ['offline', 0.3, 1], ['offline', 0.6, 1.3], ['curious', 0.6, 0.65]] },
  'gesture-lowpower': { label: 'Panne : Énergie faible', steps: [['sleepy', 0.6, 1.5], ['offline', 0.6, 1], ['offline', 0.4, 0.65], ['offline', 0.5, 0.9], ['relieved', 0.6, 0.55]] },
  'gesture-ghost': { label: 'Panne : Faux bug / comédie', steps: [['mischief', 0.5, 0.4], ['error', 0.4, 0.9], ['offline', 0.4, 0.55], ['wink', 0.4, 0.65], ['laugh', 0.4, 0.8]] },
};

/** Seconds a gesture lasts. */
export function gestureLength(id: GestureId) {
  let total = 0;
  for (const [, slide, hold] of faceGestures[id].steps) total += slide + hold;
  return total;
}

/** The expression a face settles on: the face itself, or the last expression of a gesture. */
export function restingFace(id: ExpressionId): FaceId {
  if (!Object.hasOwn(faceGestures, id)) return id as FaceId;
  const steps: readonly GestureStep[] = faceGestures[id as GestureId].steps;
  return steps[steps.length - 1]![0];
}

/**
 * The step of a gesture `elapsed` seconds after it started (the last one once it is over), with
 * the second it starts at, counted from the start of the gesture.
 */
export function gestureStep(id: GestureId, elapsed: number): { readonly step: GestureStep; readonly start: number } {
  const steps: readonly GestureStep[] = faceGestures[id].steps;
  let start = 0;
  for (const step of steps) {
    const end = start + step[1] + step[2];
    if (elapsed < end) return { step, start };
    start = end;
  }
  const last = steps[steps.length - 1]!;
  return { step: last, start: start - last[1] - last[2] };
}
