import * as z from 'zod/mini';
import { campaignManifestSchema, type CampaignManifest } from './campaign-manifest';
import { openLevel } from './level-loader';
import { readCurrentRoom, ROOM_SCHEMA_VERSION, type Room } from './room';
import { neuralBootSettingsSchema } from './neural-boot-settings';

/**
 * The game package (lot G3, ADR 0101 DP2, DP3; ADR 0103): what the Studio exports and the only thing
 * the game reads. A manifest (`campaign.json`) and one file per level (`levels/<id>.json`, or
 * `.agir` when the level carries images or models). Levels are already compiled by the Studio
 * (« Exporter pour le jeu », ADR 0097–0099) and written at the current room schema version: the
 * game validates each one once, migrates nothing and refuses a package of another version.
 */
export const GAME_PACKAGE_FORMAT = 'agi-r-game';
export const GAME_PACKAGE_VERSION = 1;
/** Levels of one package at most, and the largest level file (the level loader's own cap). */
export const GAME_PACKAGE_LIMITS = { levels: 64 } as const;

const LEVEL_ID = /^[a-z][a-z0-9-]{0,63}$/;

export const gamePackageSchema = z.strictObject({
  format: z.literal(GAME_PACKAGE_FORMAT),
  version: z.number().check(z.int()),
  /** Room schema version of every level: the game reads its own version only. */
  schemaVersion: z.number().check(z.int()),
  campaign: campaignManifestSchema,
  levels: z.array(z.strictObject({
    id: z.string().check(z.regex(LEVEL_ID)),
    file: z.string().check(z.regex(/^levels\/[a-z][a-z0-9-]{0,63}\.(json|agir)$/)),
    /** Size of the file: checked when it is read, and the weight of a room before it is fetched. */
    bytes: z.number().check(z.int(), z.positive()),
  })).check(z.minLength(1), z.maxLength(GAME_PACKAGE_LIMITS.levels)),
  /**
   * The Neural Boot of the first level (lot NB), copied here: the game reads the manifest before its
   * engine and shows the boot in these colours. Optional: absent, the V77 defaults.
   */
  boot: z.optional(neuralBootSettingsSchema),
});
export type GamePackage = z.infer<typeof gamePackageSchema>;

/**
 * Writes a package from compiled levels (Studio side): the manifest and the bytes of each file, in
 * the order given. Pure and deterministic: same levels, same bytes.
 */
export function packGame(campaign: CampaignManifest, levels: readonly { room: Room; file?: { name: string; bytes: Uint8Array } }[]) {
  const encoder = new TextEncoder();
  const files = new Map<string, Uint8Array>();
  const entries: GamePackage['levels'] = [];
  for (const { room, file } of levels) {
    if (!LEVEL_ID.test(room.id)) throw new Error(`Identifiant de niveau « ${room.id} » : minuscules, chiffres et tirets.`);
    const name = `levels/${room.id}${file?.name.endsWith('.agir') ? '.agir' : '.json'}`;
    if (files.has(name)) throw new Error(`Deux niveaux « ${room.id} » dans le paquet.`);
    const bytes = file?.bytes ?? encoder.encode(JSON.stringify(room));
    files.set(name, bytes);
    entries.push({ id: room.id, file: name, bytes: bytes.byteLength });
  }
  const boot = levels.find(level => level.room.id === campaign.entry)?.room.settings?.loading?.boot;
  const manifest = gamePackageSchema.parse({
    format: GAME_PACKAGE_FORMAT, version: GAME_PACKAGE_VERSION, schemaVersion: ROOM_SCHEMA_VERSION, campaign, levels: entries,
    ...(boot && Object.keys(boot).length ? { boot } : {}),
  });
  return { manifest, files };
}

/** Checks a package manifest (game side): format, versions, unique levels, campaign rooms known. */
export function readGamePackage(input: unknown): GamePackage {
  const format = (input as { format?: unknown } | null)?.format;
  if (format !== GAME_PACKAGE_FORMAT) throw new Error('Ce fichier n’est pas un paquet de jeu AGI-R.');
  const version = (input as { version?: unknown }).version;
  if (version !== GAME_PACKAGE_VERSION) throw new Error(`Paquet de jeu au format ${String(version)}, ce jeu lit le format ${GAME_PACKAGE_VERSION} : réexportez-le depuis le Studio.`);
  const schemaVersion = (input as { schemaVersion?: unknown }).schemaVersion;
  if (schemaVersion !== ROOM_SCHEMA_VERSION) {
    throw new Error(`Niveaux en version ${String(schemaVersion)}, ce jeu lit la version ${ROOM_SCHEMA_VERSION} : réexportez le paquet depuis le Studio.`);
  }
  const manifest = gamePackageSchema.parse(input);
  const ids = new Set(manifest.levels.map(level => level.id));
  if (ids.size !== manifest.levels.length) throw new Error('Paquet de jeu : deux niveaux portent le même identifiant.');
  const named = [manifest.campaign.entry, ...manifest.campaign.routes.flatMap(route => [route.from, route.to])];
  const unknown = named.find(id => !ids.has(id));
  if (unknown) throw new Error(`Paquet de jeu : la campagne nomme le niveau « ${unknown} », absente du paquet.`);
  return manifest;
}

/**
 * Reads one level of a package (game side): its size as announced, then the level loader with the
 * game's room reader (current version only), and the room id as announced.
 */
export function readPackagedLevel(entry: GamePackage['levels'][number], bytes: Uint8Array) {
  if (bytes.byteLength !== entry.bytes) throw new Error(`Niveau « ${entry.id} » : ${bytes.byteLength} octets, ${entry.bytes} annoncés.`);
  const level = openLevel(bytes, readCurrentRoom);
  if (level.room.id !== entry.id) throw new Error(`Niveau « ${entry.id} » : le fichier contient le niveau « ${level.room.id} ».`);
  return level;
}
