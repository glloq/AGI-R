/**
 * Expressions retired by the sorting of lot TF-4 (docs/71 § 7, schema v85) and the expression each one became.
 * A retired id met in a document or in a saved terminal state reads as its replacement.
 */
export const retiredExpressions: Readonly<Record<string, string>> = {
  worried: 'concerned', disappointed: 'sad', relaxed: 'content', confident: 'proud', upset: 'angry', excited: 'laugh',
  'talk-e': 'talk-a', 'talk-m': 'talk-closed',
  processing: 'loading', calculating: 'analyzing', syncing: 'connecting',
  'gesture-doubleblink': 'gesture-lookaround', 'gesture-impatient': 'gesture-wait', 'gesture-exhausted': 'gesture-yawn',
  'gesture-smug': 'gesture-flirt', 'gesture-desync': 'gesture-corrupt', 'gesture-signal': 'gesture-glitch',
  'gesture-crash': 'gesture-glitch', 'gesture-memory': 'gesture-infinite'
};

/** The current id of an expression: itself, or what it became when retired. */
export const currentExpression = (id: string): string => Object.hasOwn(retiredExpressions, id) ? retiredExpressions[id]! : id;
