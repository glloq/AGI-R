import { campaignManifestSchema, type CampaignManifest } from './campaign-manifest';
import { arrivalsOf, gameLevel } from './game-export';
import { withoutAuthorSource } from './model-source';
import { gamePackageSchema, packGame, GAME_PACKAGE_FORMAT } from './game-package';
import { levelFile } from './level-container';
import { openLevel } from './level-loader';
import type { ModelManifest } from './model-manifest';
import type { RoomReader } from './room-bundle';
import type { Room } from './room';
import { readZip, writeZip } from './zip';
// G.H.O.S.T. notice to AIs (greg, 2026-12-13), shipped in every exported game. Studio-only: the game's bundle never reaches this module.
import aiReadme from '../../AI_README.md?raw';

/** Name of the notice to AIs inside an exported game and at the root of the published site. */
export const AI_README_FILE = 'AI_README.md';

type Vec3 = [number, number, number];
export interface DraftImage { readonly id: string; readonly label: string; readonly bytes: Uint8Array }
export interface DraftModel { readonly id: string; readonly label: string; readonly bytes: Uint8Array; readonly manifest: ModelManifest }

/** One level of the game being assembled, with the imported resources its file carried. */
export interface DraftLevel {
  readonly room: Room;
  readonly images: readonly DraftImage[];
  readonly models: readonly DraftModel[];
}

/**
 * A game being assembled in the Studio (ADR 0104): the levels in order, the room where the visit
 * starts, where each exit leads, and an optional goal. Everything the campaign manifest says,
 * with the levels themselves instead of their ids.
 */
export interface CampaignDraft {
  id: string;
  title: string;
  levels: DraftLevel[];
  entry: string;
  routes: { from: string; exit: string; to: string; spawn: Vec3 }[];
  goal?: { room: string; entity: string; message: string } | undefined;
  migratesFrom: string[];
}

/** A campaign id from its title: lower case, digits and dashes (`Complexe R-01` → `complexe-r-01`). */
export function campaignId(title: string) {
  const base = title.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 56);
  return /^[a-z]/.test(base) ? base : `jeu-${base || 'sans-titre'}`.slice(0, 64);
}

export function emptyDraft(title = 'Mon jeu'): CampaignDraft {
  return { id: campaignId(title), title, levels: [], entry: '', routes: [], migratesFrom: [] };
}

/** The exits of a room: the doors of the campaign, each led somewhere by a route. */
export function exitsOf(room: Room) {
  return room.entities.filter(entity => entity.mechanism?.type === 'exit').map(entity => ({ id: entity.id, label: entity.label }));
}

/**
 * Adds a level (or replaces the one with the same room id), keeps its routes when it was there, and
 * makes it the entry when it is the first one.
 */
export function addLevel(draft: CampaignDraft, level: DraftLevel): CampaignDraft {
  const index = draft.levels.findIndex(other => other.room.id === level.room.id);
  const levels = index < 0 ? [...draft.levels, level] : draft.levels.map((other, at) => at === index ? level : other);
  const exits = new Set(exitsOf(level.room).map(exit => exit.id));
  const routes = draft.routes.filter(route => route.from !== level.room.id || exits.has(route.exit));
  return { ...draft, levels, routes, entry: draft.entry || level.room.id };
}

/** Removes a level and every route that leaves it or leads to it. */
export function removeLevel(draft: CampaignDraft, id: string): CampaignDraft {
  const levels = draft.levels.filter(level => level.room.id !== id);
  return {
    ...draft, levels,
    routes: draft.routes.filter(route => route.from !== id && route.to !== id),
    entry: draft.entry === id ? levels[0]?.room.id ?? '' : draft.entry,
    goal: draft.goal?.room === id ? undefined : draft.goal,
  };
}

/** Moves a level one place up or down (the order of the package and of the player's progress). */
export function moveLevel(draft: CampaignDraft, id: string, step: -1 | 1): CampaignDraft {
  const index = draft.levels.findIndex(level => level.room.id === id);
  const target = index + step;
  if (index < 0 || target < 0 || target >= draft.levels.length) return draft;
  const levels = [...draft.levels];
  [levels[index], levels[target]] = [levels[target]!, levels[index]!];
  return { ...draft, levels };
}

/**
 * Leads an exit to a room (`to` empty: the exit leads nowhere). The arrival is the room's own
 * spawn point unless one is given.
 */
export function setRoute(draft: CampaignDraft, from: string, exit: string, to: string, spawn?: Vec3): CampaignDraft {
  const routes = draft.routes.filter(route => !(route.from === from && route.exit === exit));
  const destination = draft.levels.find(level => level.room.id === to);
  if (destination) routes.push({ from, exit, to, spawn: spawn ?? [...destination.room.spawn] as Vec3 });
  return { ...draft, routes };
}

/** The campaign manifest of the draft, checked by its schema (the runtime checks the rest). */
export function draftManifest(draft: CampaignDraft): CampaignManifest {
  return campaignManifestSchema.parse({
    id: draft.id, title: draft.title, entry: draft.entry, migratesFrom: draft.migratesFrom,
    ...(draft.goal ? { goal: draft.goal } : {}),
    // Routes in the author's order, those of an exit still there only: the same draft, the same file.
    routes: draft.routes.filter(route => draft.levels.some(level => level.room.id === route.from && exitsOf(level.room).some(exit => exit.id === route.exit))),
  });
}

/** What the export reports: per level, its size before and after, and the images it reduced. */
export interface CompiledLevel { readonly id: string; readonly file: string; readonly before: number; readonly after: number; readonly reduced: readonly string[]; readonly missing: number; /** Rooms nobody can enter or see (docs/157), left out. */ readonly sealed: readonly string[] }

/**
 * Compiles the draft into a game package (ADR 0103) inside one ZIP (ADR 0104): each level through
 * « Exporter pour le jeu » (`gameLevel`), its images through `prepareImage` (reduced for the game in
 * the browser, ADR 0099), then `levelFile` (`.agir` with its resources, `.json` without).
 * `shipped` names the models every AGI-R carries (never written).
 */
export async function compileDraft(
  draft: CampaignDraft,
  options: { prepareImage?: (image: DraftImage) => Promise<DraftImage & { readonly reduced?: { readonly from: readonly number[]; readonly to: readonly number[] } | undefined }>; shipped?: (id: string) => boolean } = {},
) {
  const campaign = draftManifest(draft);
  const report: CompiledLevel[] = [];
  const levels = [];
  for (const level of draft.levels) {
    const compiled = gameLevel(level.room, { arrivals: arrivalsOf(campaign, level.room.id) });
    const reduced: string[] = [];
    const images = [];
    for (const image of level.images) {
      const prepared: DraftImage & { readonly reduced?: { readonly from: readonly number[]; readonly to: readonly number[] } | undefined } = options.prepareImage ? await options.prepareImage(image) : image;
      if (prepared.reduced) reduced.push(`${prepared.label} ${prepared.reduced.from.join('×')} → ${prepared.reduced.to.join('×')}`);
      images.push({ id: prepared.id, label: prepared.label, bytes: prepared.bytes });
    }
    const file = levelFile(compiled.room, images, level.models.map(model => ({ ...model, bytes: withoutAuthorSource(model.bytes) })), options.shipped);
    const bytes = file.content instanceof Uint8Array ? file.content : undefined;
    levels.push({ room: compiled.room, ...(bytes ? { file: { name: `${compiled.room.id}.agir`, bytes } } : {}) });
    report.push({ id: compiled.room.id, file: '', before: compiled.bytes.before, after: bytes?.byteLength ?? 0, reduced, missing: file.missing.length + file.missingModels.length, sealed: compiled.reach.rooms.map(room => room.label) });
  }
  const { manifest, files } = packGame(campaign, levels);
  manifest.levels.forEach((entry, index) => Object.assign(report[index]!, { file: entry.file, after: entry.bytes }));
  const archive = new Map<string, Uint8Array>([
    ['campaign.json', new TextEncoder().encode(`${JSON.stringify(manifest, null, 2)}\n`)], ...files,
    [AI_README_FILE, new TextEncoder().encode(aiReadme)],
  ]);
  return { files: archive, rooms: levels.map(level => level.room), zip: writeZip(archive), manifest, report };
}

/**
 * Opens a game package for editing (Studio side): from its ZIP, or from its files. Levels are read
 * with the Studio's room reader (`readRoom`): an older package is upgraded, then re-exported.
 */
export function draftFromPackage(files: ReadonlyMap<string, Uint8Array>, read: RoomReader): CampaignDraft {
  const manifestBytes = files.get('campaign.json');
  if (!manifestBytes) throw new Error('Ce paquet n’a pas de campaign.json.');
  const raw = JSON.parse(new TextDecoder().decode(manifestBytes)) as { format?: unknown };
  if (raw?.format !== GAME_PACKAGE_FORMAT) throw new Error('Ce fichier n’est pas un paquet de jeu AGI-R.');
  // Any schema version: the Studio reads older levels with migrations.
  const manifest = gamePackageSchema.parse(raw);
  const levels = manifest.levels.map(entry => {
    const bytes = files.get(entry.file);
    if (!bytes) throw new Error(`Niveau « ${entry.id} » absent du paquet (${entry.file}).`);
    const opened = openLevel(bytes, read);
    if (opened.room.id !== entry.id) throw new Error(`Niveau « ${entry.id} » : le fichier contient le niveau « ${opened.room.id} ».`);
    return { room: opened.room, images: opened.images, models: opened.models };
  });
  const { campaign } = manifest;
  return {
    id: campaign.id, title: campaign.title ?? campaign.id, levels, entry: campaign.entry,
    routes: campaign.routes.map(route => ({ ...route, spawn: [...route.spawn] as Vec3 })),
    goal: campaign.goal, migratesFrom: [...campaign.migratesFrom],
  };
}

/** `draftFromPackage` of a ZIP archive: the levels alone, or a game ready to host (docs/184), whose levels are under `game/`. */
export function draftFromZip(bytes: Uint8Array, read: RoomReader) {
  const files = readZip(bytes);
  if (files.has('campaign.json') || !files.has('game/campaign.json')) return draftFromPackage(files, read);
  return draftFromPackage(new Map([...files].flatMap(([name, content]) => (name.startsWith('game/') ? [[name.slice('game/'.length), content] as const] : []))), read);
}
