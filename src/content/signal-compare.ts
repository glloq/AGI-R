/**
 * How a comparator reads a number (signals v16, second number v32): pure functions used by the
 * world, its explanations and the Lab. Kept apart from `signal-migration.ts` so that playing a
 * level never loads migration code (ADR 0101, DP3).
 */

/** The comparisons a second number can take part in (v32): the others read values written in the block. */
export const comparesWith = (mode: string) => mode === 'equal' || mode === 'at-least' || mode === 'at-most';

/** How a comparator reads a number (v16). */
export type Comparison =
  | { readonly mode: 'equal'; readonly value: number; readonly tolerance?: number }
  | { readonly mode: 'at-least' | 'at-most'; readonly value: number }
  | { readonly mode: 'between'; readonly value: number; readonly max: number }
  | { readonly mode: 'one-of'; readonly values: readonly number[] };

export function compareNumber(comparison: Comparison, number: number): boolean {
  switch (comparison.mode) {
    // Without a tolerance the comparison is exact, as it always was.
    case 'equal': return comparison.tolerance ? Math.abs(number - comparison.value) <= comparison.tolerance : number === comparison.value;
    case 'at-least': return number >= comparison.value;
    case 'at-most': return number <= comparison.value;
    case 'between': return number >= comparison.value && number <= comparison.max;
    case 'one-of': return comparison.values.includes(number);
  }
}

/**
 * A comparison in words (inspector, docs/35): « est au cran 3 », « est au cran 3 ou plus »…
 * With `steps` false (a sum, a transmission), the number is « vaut ».
 */
export function comparisonText(comparison: Comparison, steps = true) {
  const at = steps ? 'est au cran' : 'vaut';
  switch (comparison.mode) {
    case 'equal': return comparison.tolerance ? `${at} ${comparison.value} à ${comparison.tolerance} près` : `${at} ${comparison.value}`;
    case 'at-least': return `${at} ${comparison.value} ou plus`;
    case 'at-most': return `${at} ${comparison.value} ou moins`;
    case 'between': return steps ? `est entre les crans ${comparison.value} et ${comparison.max}` : `vaut entre ${comparison.value} et ${comparison.max}`;
    case 'one-of': return `${at} ${comparison.values.join(' ou ')}`;
  }
}
