import * as z from 'zod/mini';

/**
 * Schema of the boot transmissions catalog (src/content/boot-transmissions.json). Kept out of the
 * boot chunk: the bundled catalog is checked by the unit tests; a future editor (TR-01, Studio)
 * validates its imports with it.
 */
export const transmissionCatalogSchema = z.strictObject({
  schemaVersion: z.literal(1),
  transmissions: z.array(z.strictObject({
    id: z.string().check(z.regex(/^[a-z][a-z0-9-]{0,63}$/)),
    category: z.enum(['humor', 'lore']),
    text: z.string().check(z.minLength(1), z.maxLength(160)),
  })).check(z.minLength(2), z.maxLength(200), z.refine(
    list => new Set(list.map(item => item.id)).size === list.length && new Set(list.map(item => item.text)).size === list.length,
    'Identifiants et textes de transmission uniques.',
  )),
});

export type TransmissionCatalog = z.infer<typeof transmissionCatalogSchema>;
