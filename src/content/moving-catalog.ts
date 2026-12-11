import { catalogFamilies, itemValues, type CatalogItem } from './catalog-sections';
import { createPiece } from './pieces';
import { prefabLibrary } from './prefabs';
import type { Mechanism } from './room';

/*
 * « En mouvement » of the catalogue (lot OU-2, greg 2026-12-11, réponse 305): every catalogue entry
 * that moves by itself or on command once placed (doors, slides, lifts, conveyors, articulated
 * arms, animations), read from the mechanisms it creates, never from a list kept by hand. The
 * entries stay in their own families too; this is a second way in.
 */

type MovingType = Extract<Mechanism['type'], 'door' | 'slider' | 'elevator' | 'conveyor' | 'articulated' | 'animation'>;

/** The sections of « En mouvement », by what moves (first moving mechanism of the entry). */
const SECTIONS: readonly { readonly id: string; readonly label: string; readonly types: readonly MovingType[]; readonly assemblies?: true }[] = [
  { id: 'portes', label: 'Portes, trappes et coulisses', types: ['door', 'slider'] },
  { id: 'portes-pretes', label: 'Portes prêtes (assemblages)', types: ['door', 'slider'], assemblies: true },
  { id: 'ascenseurs', label: 'Ascenseurs et plateformes', types: ['elevator'] },
  { id: 'machines', label: 'Machines et bras', types: ['conveyor', 'articulated'] },
  { id: 'animes', label: 'Objets animés', types: ['animation'] },
];
const MOVING = new Set<string>(SECTIONS.flatMap(section => section.types));

/** The mechanism types an entry creates: a prefab's (and its children's), or the piece's. */
function typesOf(value: string, seen = new Set<string>()): string[] {
  if (value.startsWith('prefab:')) {
    const key = value.slice(7);
    const prefab = prefabLibrary[key];
    if (!prefab || seen.has(key)) return [];
    seen.add(key);
    return [
      ...prefab.entities.flatMap(entity => entity.mechanism ? [entity.mechanism.type] : []),
      ...(prefab.children ?? []).flatMap(child => typesOf(`prefab:${child.prefab}`, seen)),
    ];
  }
  // Imported models are only known once listed; they never move by themselves.
  if (value.startsWith('model:')) return [];
  try {
    const type = createPiece({ entities: [] }, value).mechanism?.type;
    return type ? [type] : [];
  } catch {
    return [];
  }
}

/** What moves in an entry (its first moving mechanism), or undefined if nothing does. */
export function movingType(value: string): MovingType | undefined {
  return typesOf(value).find(type => MOVING.has(type)) as MovingType | undefined;
}

/**
 * Assemblies whose door is the prize of a puzzle (code, key, photo…): logic first, they stay in
 * « Assemblages » only. A ready door comes with its own button or sensor, and moves.
 */
const LOGIC_SECTIONS = new Set(['assemblies/enigmes', 'assemblies/optique']);

export interface MovingSection {
  readonly key: string;
  readonly label: string;
  readonly items: readonly CatalogItem[];
}

let cached: MovingSection[] | undefined;

/**
 * The sections of « En mouvement »: every moving entry of the catalogue (variants kept together
 * when they all move), in catalogue order, under what moves. Computed once.
 */
export function movingSections(): readonly MovingSection[] {
  if (cached) return cached;
  const items = new Map<string, CatalogItem[]>(SECTIONS.map(section => [section.id, []]));
  const placed = new Set<string>();
  for (const family of catalogFamilies) for (const section of family.sections) for (const item of section.items) {
    if (LOGIC_SECTIONS.has(`${family.id}/${section.id}`)) continue;
    const values = itemValues(item).filter(value => !placed.has(value));
    const moving = values.filter(value => movingType(value));
    if (!moving.length) continue;
    for (const value of moving) placed.add(value);
    const assembly = moving[0]!.startsWith('prefab:');
    const type = movingType(moving[0]!)!;
    const target = SECTIONS.find(entry => entry.types.includes(type) && Boolean(entry.assemblies) === assembly) ?? SECTIONS.find(entry => entry.types.includes(type))!;
    items.get(target.id)!.push(moving.length > 1 ? moving as unknown as readonly [string, ...string[]] : moving[0]!);
  }
  cached = SECTIONS.map(section => ({ key: `moving/${section.id}`, label: section.label, items: items.get(section.id)! })).filter(section => section.items.length);
  return cached;
}
