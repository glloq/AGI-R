import type { KitAssetId } from '../../content/asset-kit';
import { catalogFamilies, itemValues } from '../../content/catalog-sections';
import { kitAssets, offeredKitIds } from '../../content/kit-catalog';

/**
 * What the Meshs library offers, sorted and searchable (docs/59 § 7): the kit by the catalogue's
 * own families and sections (the ones « Construire » shows), the rest of the kit by its category,
 * and a search that ranks names starting with the words typed first. Pure: no DOM.
 */

export const normalise = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export interface KitGroup {
  readonly id: string;
  /** « Famille › Section », as in the catalogue of « Construire ». */
  readonly label: string;
  readonly items: readonly KitAssetId[];
}

const otherLabels: Record<string, string> = { structure: 'Structure', mécanisme: 'Mécanismes', optique: 'Optique', décor: 'Décor', éclairage: 'Éclairage' };

let groups: readonly KitGroup[] | undefined;

/** The families of the kit's groups (the part of their id before « / »), in order, with their size. */
export function kitFamilies(): { id: string; label: string; count: number }[] {
  const list: { id: string; label: string; count: number }[] = [];
  for (const group of kitGroups()) {
    const id = group.id.split('/')[0]!;
    const label = id === 'autres' ? 'Autres' : group.label.split(' › ')[0]!;
    const known = list.find(item => item.id === id);
    if (known) known.count += group.items.length;
    else list.push({ id, label, count: group.items.length });
  }
  return list;
}

/** The kit in the catalogue's order; elements the catalogue does not list, by category, at the end. */
export function kitGroups(): readonly KitGroup[] {
  if (groups) return groups;
  const known = new Set<string>(offeredKitIds);
  const placed = new Set<string>();
  const list: KitGroup[] = [];
  for (const family of catalogFamilies) {
    for (const section of family.sections) {
      const items = section.items.flatMap(itemValues).filter(value => value.startsWith('kit:')).map(value => value.slice(4)).filter(id => known.has(id) && !placed.has(id)) as KitAssetId[];
      for (const id of items) placed.add(id);
      if (items.length) list.push({ id: `${family.id}/${section.id}`, label: family.label === section.label ? family.label : `${family.label} › ${section.label}`, items });
    }
  }
  const rest = new Map<string, KitAssetId[]>();
  for (const id of offeredKitIds) {
    if (placed.has(id)) continue;
    const category = kitAssets[id].category;
    rest.set(category, [...(rest.get(category) ?? []), id]);
  }
  for (const [category, items] of rest) {
    list.push({ id: `autres/${category}`, label: `Autres · ${otherLabels[category] ?? category}`, items: [...items].sort((a, b) => kitAssets[a].label.localeCompare(kitAssets[b].label, 'fr')) });
  }
  groups = list;
  return list;
}

/** The group label of each kit element (shown beside it in search results). */
export function kitGroupOf(id: KitAssetId) {
  return kitGroups().find(group => group.items.includes(id))?.label ?? '';
}

export interface Searchable {
  readonly key: string;
  readonly label: string;
  /** Where it comes from, searched too (« Bureau », « Profilés »…). */
  readonly where: string;
}

/**
 * The entries matching every word of `query` (accents and case ignored), best first: a name that
 * starts with the query, then a word of the name that starts with a word typed, then the rest;
 * at equal rank, the shorter name. At most `most`.
 */
export function searchEntries<T extends Searchable>(entries: readonly T[], query: string, most = 60): T[] {
  const words = normalise(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const whole = words.join(' ');
  const ranked: { entry: T; rank: number }[] = [];
  for (const entry of entries) {
    const name = normalise(entry.label);
    const text = `${name} ${normalise(entry.where)}`;
    if (!words.every(word => text.includes(word))) continue;
    const nameWords = name.split(/[\s'’·(),-]+/);
    const rank = name.startsWith(whole) ? 0 : words.every(word => nameWords.some(part => part.startsWith(word))) ? 1 : words.every(word => name.includes(word)) ? 2 : 3;
    ranked.push({ entry, rank });
  }
  return ranked.sort((a, b) => a.rank - b.rank || a.entry.label.length - b.entry.label.length || a.entry.label.localeCompare(b.entry.label, 'fr')).slice(0, most).map(item => item.entry);
}

/** Recently used library entries (kept by the browser, a short list of keys). */
export const RECENT_KEY = 'agi-r-meshs-recent';
export const RECENT_MOST = 10;

export function readRecent(storage: Pick<Storage, 'getItem'> | undefined): string[] {
  try {
    const raw: unknown = JSON.parse(storage?.getItem(RECENT_KEY) ?? '[]');
    return Array.isArray(raw) ? raw.filter((key): key is string => typeof key === 'string' && /^[a-z]+:[\w.-]{1,80}$/.test(key)).slice(0, RECENT_MOST) : [];
  } catch {
    return [];
  }
}

export function noteRecent(list: readonly string[], key: string) {
  return [key, ...list.filter(item => item !== key)].slice(0, RECENT_MOST);
}
