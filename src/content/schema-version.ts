/*
 * Real conversions of the room schema after v98, in the order they apply (docs/80 MD-4). The
 * version of a document is v98 plus the number of conversions it went through: the number of a
 * conversion is its place in this list, given when its branch merges, so two threads never fight
 * over « v99 ». One id per line; the conversion itself is `./migrations/<id>.ts` (`export default`), a folder the
 * game never reaches (tests/architecture.test.ts).
 *
 * A new *optional* field is not a conversion: it changes neither this list nor the version.
 *
 * `.gitattributes` merges this file with `merge=union`: two branches that each add their line at
 * the end keep both, in the order of the merges. Merge main into the branch locally (GitHub's
 * merge button ignores merge drivers), then regenerate the published levels (`npm run
 * game:package`) and the content JSON at the new version.
 */
export const SCHEMA_BASE_VERSION = 98;

export const MIGRATION_ORDER: readonly string[] = [
  'surface-presets',
  'projectors-to-screens',
];
