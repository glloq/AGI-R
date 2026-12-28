import { compactModel } from '../content/arcade-variants';
import { kitAssetFor } from '../content/asset-kit';
import { GRABBER_ARM_MODEL, ROBOT_ARM_MODEL } from '../content/bundled-models';
import { AI_README_FILE } from '../content/campaign-draft';
import type { CampaignManifest } from '../content/campaign-manifest';
import { posters } from '../content/poster-library';
import { readCurrentRoom, ROOM_SCHEMA_VERSION, type Room } from '../content/room';
import { writeZip } from '../content/zip';
import { EXPORTED_MARK } from '../loading/preview-storage';
import { visuals } from '../rendering/visuals';
import { families, givesLaser } from '../runtime/families';
import { levelUsesZia } from '../runtime/zia-memory';
import { ENGINE_LIST_FILE, ENGINE_LIST_VERSION, familyPart, objectPart, posterPart, visualPart, type EngineList } from './engine-parts';

/**
 * A game ready to host (docs/184, ADR 0256): the levels of « Assembler le jeu » and the engine that
 * plays them, in one ZIP whose content goes into any folder of any site, and the line that shows it
 * inside a page. The engine is the one published beside this Lab, taken file by file: only what the levels use
 * (greg, 2026-12-22), read with the same rules as the game itself.
 */

/** The parts of the engine these compiled levels use. */
export function partsOf(compiled: readonly Room[], capabilities?: CampaignManifest['capabilities']): Set<string> {
  // An exported level leaves its default values out (« bulb », the style of a lamp): read as the game reads it.
  const rooms = compiled.map(readCurrentRoom);
  const parts = new Set<string>();
  const text = JSON.stringify(rooms);
  const uses = (part: string, used: boolean) => { if (used) parts.add(part); };
  for (const room of rooms) {
    for (const id of families.usedBy(room)) parts.add(familyPart(id));
    for (const id of visuals.usedBy(room)) parts.add(visualPart(id));
    // The objects `loadRoomLots` downloads (`room-lots.ts`).
    for (const entity of room.entities) uses(objectPart(kitAssetFor(entity)), !compactModel(entity));
    uses('zia', levelUsesZia(room));
  }
  uses(familyPart('laser'), givesLaser(capabilities));
  uses('terminals', parts.has(familyPart('terminals')));
  uses('arcade', text.includes('"arcade-cabinet"'));
  uses('games', /"(grid|circuit|table)":/.test(text));
  // Worn from the start, or put on by an action of R-01.
  uses('vest', /"trainee":true|jacket/.test(text));
  uses('arm', text.includes(ROBOT_ARM_MODEL));
  uses('grabber', text.includes(GRABBER_ARM_MODEL));
  for (const poster of posters) uses(posterPart(poster.file), text.includes(`"${poster.id}"`));
  return parts;
}

/** The files of the engine these parts need, the page first. */
export function engineFilesOf(list: EngineList, parts: ReadonlySet<string>) {
  return [...new Set([...list.base, ...[...parts].flatMap(part => list.parts[part] ?? [])])];
}

/** Checks the list published beside the Lab. */
export function readEngineList(input: unknown): EngineList {
  const list = input as Partial<EngineList> | null;
  if (list?.version !== ENGINE_LIST_VERSION || !Array.isArray(list.base) || !list.parts) throw new Error('Moteur du jeu introuvable : rechargez le Lab, puis réessayez.');
  if (list.schemaVersion !== ROOM_SCHEMA_VERSION) throw new Error('Le site a été mis à jour depuis l’ouverture du Lab : rechargez la page, puis réessayez.');
  const names = [...list.base, ...Object.values(list.parts).flat()];
  if (names.some(name => typeof name !== 'string' || !/^(index\.html|(assets|robot)(\/[A-Za-z0-9][A-Za-z0-9._-]*)+)$/.test(name))) throw new Error('Moteur du jeu : nom de fichier refusé.');
  return list as EngineList;
}

const escapeHtml = (text: string) => text.replace(/[&<>"]/g, sign => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[sign]!);

/** The game's page with the game's title, and the mark that keeps its saves apart (`loading/preview-storage.ts`). */
export function hostedPage(html: string, title: string) {
  const page = html.replace(/<title>[^<]*<\/title>/, () => `<title>${escapeHtml(title)}</title>\n  <meta name="${EXPORTED_MARK}" content="1">`);
  if (!page.includes(EXPORTED_MARK)) throw new Error('Page du jeu inattendue : rechargez le Lab, puis réessayez.');
  return page;
}

/** The address of the game's folder as the author means it: `mon-site.fr/jeu` → `https://mon-site.fr/jeu/`. */
export function folderAddress(input: string) {
  let address = input.trim() || 'jeu/';
  if (/^[a-z][a-z0-9+.-]*:/i.test(address) && !/^https?:\/\//i.test(address)) return undefined;
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}(\/|$)/i.test(address) && !/^[^/]+\.html?$/i.test(address)) address = `https://${address}`;
  return /\/$|\.html?$|[?#]/i.test(address) ? address : `${address}/`;
}

/**
 * The line that shows the game in a page. A frame: the game's styles, keys and full screen stay its
 * own. 16/9, never taller than the screen (a phone lying down).
 */
export const embedLine = (address: string, title: string) =>
  `<iframe src="${escapeHtml(address)}" title="${escapeHtml(title)}" style="display:block;width:100%;aspect-ratio:16/9;max-height:100vh;border:0" allow="autoplay; fullscreen"></iframe>`;

const readme = (title: string, line: string) => `${title}
${'='.repeat(title.length)}

1. Mettez tout le contenu de ce .zip dans un dossier de votre site (par exemple jeu/).
   Le jeu s'ouvre à l'adresse de ce dossier.

2. Pour le montrer dans une page, collez cette ligne à l'endroit voulu
   (src = l'adresse du dossier) :

${line}

À savoir
- Le jeu doit être servi par un site : un double-clic sur index.html ne le lance pas.
- Dans une page, le joueur clique dans le jeu pour que le clavier réponde.
- La progression reste dans le navigateur du joueur. Si la page et le jeu sont sur
  deux sites différents, certains navigateurs l'effacent ou la refusent : le jeu
  se joue quand même. Mettre les deux sur le même site évite ce cas.
- Pour changer les niveaux : le Lab ouvre ce .zip (« Ouvrir un jeu »).
`;

export interface HostedGameInput {
  readonly title: string;
  readonly line: string;
  readonly capabilities?: CampaignManifest['capabilities'];
  readonly rooms: readonly Room[];
  /** Files of the game package (`compileDraft`), put under `game/`. */
  readonly files: ReadonlyMap<string, Uint8Array>;
  /** Reads a file published beside the Lab. */
  readonly read: (path: string) => Promise<Uint8Array>;
}

/** Writes the ZIP: the page, the engine's files these levels use, the levels, and how to put it online. */
export async function hostedGame(input: HostedGameInput) {
  const decode = (bytes: Uint8Array) => new TextDecoder().decode(bytes);
  const encode = (text: string) => new TextEncoder().encode(text);
  let parsed: unknown;
  try { parsed = JSON.parse(decode(await input.read(ENGINE_LIST_FILE))); } catch { /* no list: said below */ }
  const names = engineFilesOf(readEngineList(parsed), partsOf(input.rooms, input.capabilities));
  const contents = await Promise.all(names.map(async name => [name, await input.read(name)] as const));
  const files = new Map<string, Uint8Array>();
  for (const [name, bytes] of contents) {
    if (name !== 'index.html') { files.set(name, bytes); continue; }
    const html = decode(bytes);
    // Published again between two reads: the page would call files of another version.
    if ([...html.matchAll(/(?:src|href)="\.\/(assets\/[^"]+)"/g)].some(match => !names.includes(match[1]!))) throw new Error('Le site vient d’être mis à jour : rechargez le Lab, puis réessayez.');
    files.set(name, encode(hostedPage(html, input.title)));
  }
  const engine = [...files.values()].reduce((sum, bytes) => sum + bytes.byteLength, 0);
  for (const [name, bytes] of input.files) files.set(`game/${name}`, bytes);
  const notice = input.files.get(AI_README_FILE);
  if (notice) files.set(AI_README_FILE, notice);
  files.set('LISEZ-MOI.txt', encode(readme(input.title, input.line)));
  return { zip: writeZip(files), files, engine };
}
