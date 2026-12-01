/**
 * Terminal answers are compared without case, surrounding spaces or Unicode composition
 * differences. Shared by the room schema (duplicates, decoys) and the world (answers).
 */
export function normalizeAnswer(text: string) {
  return text.trim().normalize('NFC').toLowerCase();
}
