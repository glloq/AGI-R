import { kitAssets, kitAssetIds, kitAssetFor, kitFinish, type KitAssetId } from '../content/asset-kit';
import { createPiece, pieceKinds, pieceMount } from '../content/pieces';
import { prefabLibrary } from '../content/prefabs';
import { roomTemplates } from '../content/room-templates';
import { surfaceMaterials, artworkNames, artworkIds, markingSymbols } from '../content/surface-materials';
import { consoleFaces, faceIds } from '../content/console-faces';
import { bundledImages } from '../content/image-library';
import { CUES } from '../audio/cues';
import { pictureImage, listPictures } from '../loading/pictures';
import { paintFace } from '../rendering/console/face-painter';
import { paintArtwork } from '../rendering/surfaces/artworks';
import { paintMarking } from '../rendering/surfaces/decal';
import { renderThumbnails, pictureOf, thumbnailStats, type ThumbnailStats } from '../rendering/thumbnails';
import { KIT_TRIANGLE_BUDGET } from '../rendering/kit/build';
import manifest from '../content/robot-assets.json';
import './asset-catalog.css';

const families: readonly [string, readonly KitAssetId[]][] = [
  ['Construction et circulation', ['block', 'blast-door', 'exit-hatch', 'pillar', 'girder', 'ladder', 'ramp', 'stairs', 'platform-plate', 'platform-block', 'lift-platform']],
  ['Commandes et mécanique', ['switch-panel', 'push-button', 'logic-unit', 'signal-lamp', 'crank', 'lever', 'gear', 'floor-plate', 'valve']],
  ['Optique et capteurs', ['shutter', 'mirror', 'projector', 'receiver', 'filter-frame', 'beacon', 'laser-emitter', 'lens-mount']],
  ['Éclairage', ['lamp-bulb', 'lamp-ceiling', 'lamp-wall', 'lamp-floor', 'lamp-spot', 'lamp-strip', 'light-sensor', 'shadow-glyph', 'desk-lamp']],
  ['Informatique et IA', ['terminal', 'ai-console', 'floppy', 'server-rack', 'monitor', 'keypad', 'computer-tower', 'printer']],
  ['Objets et accès', ['module', 'socket', 'key', 'keyhole', 'toolbox', 'cargo-crate', 'barrel', 'cable-reel', 'traffic-cone', 'cardboard-box', 'pallet', 'stacked-boxes']],
  ['Équipements industriels', ['pipe-vertical', 'pipe-horizontal', 'vent', 'fan', 'generator', 'tank', 'cable-tray', 'drill-press', 'conveyor', 'workbench', 'storage-rack']],
  ['Laboratoire', ['microscope', 'beaker-rack', 'optical-table']],
  ['Mobilier et rangement', ['shelf', 'locker', 'table', 'chair', 'filing-cabinet', 'bookcase', 'desk', 'office-chair', 'coat-rack']],
  ['Pause et cuisine', ['water-cooler', 'fridge', 'kitchen-counter', 'coffee-machine', 'microwave', 'vending-machine']],
  ['Salon et décoration', ['sofa', 'armchair', 'coffee-table', 'rug', 'tv-stand', 'plant', 'trash-bin', 'clock']],
  ['Signalétique et affichage', ['sign', 'whiteboard', 'corkboard']],
];

export function assetFamily(id: KitAssetId) {
  return families.find(([, ids]) => ids.includes(id))?.[0] ?? 'À classer';
}

type Entry = {
  id: string;
  label: string;
  family: string;
  kind: string;
  preview?: string;
  info: string[];
  model?: KitAssetId;
  image?: () => HTMLCanvasElement | Promise<HTMLCanvasElement | undefined>;
  stats?: ThumbnailStats;
  unavailable?: boolean;
};

const empty = { entities: [] };
const fmt = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 2 });
const dimension = (size: readonly number[]) => size.map(n => fmt(n * 100)).join(' × ') + ' cm';

function faceImage(id: (typeof faceIds)[number]) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 96;
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#071910';
  g.fillRect(0, 0, 96, 96);
  paintFace(g, consoleFaces[id], 48, 48, 40, '#7bff98');
  return canvas;
}

function markingImage(symbol: (typeof markingSymbols)[number]) {
  const decal = createPiece(empty, 'decal').mechanism;
  if (decal?.type !== 'decal') throw new Error('Marquage indisponible');
  return paintMarking({ ...decal, content: 'symbol', symbol }, '#d8e6e3', [1, 1], 96);
}

export function catalogInventory(): Entry[] {
  const kit: Entry[] = kitAssetIds.map(id => {
    const asset = kitAssets[id];
    return { id: 'kit:' + id, label: asset.label, family: assetFamily(id), kind: 'Modèle 3D', model: id, preview: 'kit:' + id,
      info: [dimension(asset.size), 'Finition : ' + kitFinish(id), 'Compatibilité : ' + (asset.mechanisms.join(', ') || 'décor'), 'Décor autonome : ' + ('decor' in asset && asset.decor ? 'oui' : 'non')] };
  });
  const variants: Entry[] = pieceKinds.map(id => {
    const entity = createPiece(empty, id);
    return { id: 'piece:' + id, label: entity.label, family: 'Variantes de placement', kind: 'Variante', preview: id, model: kitAssetFor(entity),
      info: [dimension(entity.size), 'Modèle : ' + kitAssetFor(entity), 'Mécanisme : ' + (entity.mechanism?.type ?? 'aucun'), 'Solide : ' + (entity.solid ? 'oui' : 'non'), 'Placement : ' + pieceMount(id)] };
  });
  return [
    ...kit,
    { id: 'robot:lowpoly', label: 'R-01 procédural', family: 'Robot', kind: 'Robot', preview: 'robot:lowpoly', info: ['Modèle de démarrage', 'Budget : 600 triangles', 'Sans fichier externe'] },
    { id: 'robot:glb', label: 'R-01 v4.1 détaillé', family: 'Robot', kind: 'Robot', preview: 'robot:glb', info: ['GLB', fmt(manifest.detailed.bytes / 1024) + ' Kio (fichier)', manifest.detailed.path] },
    ...variants,
    ...Object.entries(prefabLibrary).map(([id, prefab]) => ({ id: 'prefab:' + id, label: prefab.label, family: 'Assemblages / prefabs', kind: 'Prefab', preview: 'prefab:' + id, info: [prefab.entities.length + ' entités directes', (prefab.links?.length ?? 0) + ' liaisons directes'] })),
    ...Object.entries(roomTemplates).map(([id, template]) => ({ id: 'template:' + id, label: template.label, family: 'Modèles de salle', kind: 'Salle', preview: 'template:' + id, info: [template.description, 'Aperçu ouvert : 4 × 4 × 2,5 m, parois proches et plafond masqués'] })),
    ...Object.entries(surfaceMaterials).map(([id, material]) => ({ id: 'material:' + id, label: material.label, family: 'Matériaux', kind: 'Texture procédurale', preview: 'material:' + id, info: ['Répétition : ' + fmt(material.tile) + ' m', 'Sans fichier externe'] })),
    ...artworkIds.map(id => ({ id: 'art:' + id, label: artworkNames[id], family: 'Œuvres et documents', kind: 'Image procédurale', image: () => paintArtwork(id, [1, 1], 'none', 96), info: ['Dessin canvas'] })),
    ...markingSymbols.map(id => ({ id: 'mark:' + id, label: id, family: 'Marquages', kind: 'Symbole', image: () => markingImage(id), info: ['Dessin canvas'] })),
    ...faceIds.map(id => ({ id: 'face:' + id, label: consoleFaces[id].label, family: 'Visages de console', kind: 'Expression', image: () => faceImage(id), info: ['Dessin paramétrique canvas'] })),
    ...bundledImages.map(image => ({ id: image.id, label: image.label, family: 'Images embarquées', kind: 'PNG', image: () => pictureImage(image.id), info: [image.width + ' × ' + image.height + ' px', image.file] })),
    ...CUES.map(id => ({ id: 'sound:' + id, label: id, family: 'Audio', kind: 'Son synthétisé', info: ['Signal audio procédural'] })),
  ];
}

const normalize = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
function node<K extends keyof HTMLElementTagNameMap>(tag: K, text?: string) {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  return el;
}

export function mount(host: HTMLElement) {
  const controller = new AbortController();
  const entries = catalogInventory();
  host.innerHTML = '<main class="asset-catalog"><header><p class="mode">AGI-R / Studio</p><h1>Bibliothèque des assets</h1><p>Inventaire de référence du kit natif. Mesures des maillages isolés, hors ombres, effets et fusion des objets de la salle.</p><a href="./?page=studio">Retour au Studio</a></header><div class="asset-toolbar"><input type="search" placeholder="Nom, identifiant, mécanisme…" aria-label="Rechercher un asset"><select aria-label="Famille"></select><select aria-label="Tri"><option value="name">Nom</option><option value="triangles">Triangles décroissants</option></select><button type="button" data-export>Exporter JSON</button></div><p data-summary role="status"></p><div data-entries></div></main>';
  const main = host.querySelector<HTMLElement>('.asset-catalog')!;
  const search = main.querySelector<HTMLInputElement>('input')!;
  const family = main.querySelectorAll<HTMLSelectElement>('select')[0]!;
  const sort = main.querySelectorAll<HTMLSelectElement>('select')[1]!;
  const results = main.querySelector<HTMLElement>('[data-entries]')!;
  const summary = main.querySelector<HTMLElement>('[data-summary]')!;
  const images = new Map<string, string>();
  const cards = new Map<string, { image: HTMLImageElement; meta: HTMLElement }>();
  const measured = new Set<string>();
  const updateFamilies = () => {
    const selected = family!.value;
    family!.replaceChildren(new Option('Toutes les familles', ''), ...[...new Set(entries.map(e => e.family))].map(f => new Option(f, f)));
    family!.value = selected;
  };
  function details(entry: Entry) {
    const s = entry.stats;
    const lines = [...entry.info];
    if (s) {
      lines.unshift(fmt(s.triangles) + ' triangles · ' + fmt(s.vertices) + ' sommets');
      lines.push(s.meshes + ' maillages · ' + s.materials + ' matériaux', fmt(s.geometryBytes / 1024) + ' Kio de buffers géométriques', 'Encombrement visuel : ' + dimension(s.size));
      if (entry.kind === 'Modèle 3D') lines.push('Budget kit : ' + fmt(s.triangles / KIT_TRIANGLE_BUDGET * 100) + ' %');
    } else if (entry.preview && !entry.preview.startsWith('material:')) {
      lines.unshift(entry.unavailable ? 'Mesure indisponible' : 'Mesure en cours…');
    } else lines.unshift('Triangles : non applicable');
    return lines;
  }
  function update(entry: Entry) {
    const card = cards.get(entry.id);
    if (!card) return;
    const image = images.get(entry.id);
    if (image) { card.image.src = image; card.image.hidden = false; card.image.previousElementSibling?.setAttribute('hidden', ''); }
    card.meta.replaceChildren(...details(entry).map(line => node('div', line)));
  }
  function render() {
    cards.clear();
    results.replaceChildren();
    const query = normalize(search.value.trim());
    const filtered = entries.filter(e => (!family!.value || e.family === family!.value) && normalize([e.id, e.label, e.family, ...e.info].join(' ')).includes(query));
    const groups = new Map<string, Entry[]>();
    for (const entry of filtered) {
      const group = groups.get(entry.family) ?? [];
      group.push(entry);
      groups.set(entry.family, group);
    }
    for (const [name, group] of groups) {
      const section = node('section');
      section.append(node('h2', name + ' (' + group.length + ')'));
      const grid = node('div');
      grid.className = 'asset-grid';
      const compare = (a: Entry, b: Entry) => a.label.localeCompare(b.label, 'fr');
      group.sort(sort!.value === 'triangles' ? (a, b) => (b.stats?.triangles ?? -1) - (a.stats?.triangles ?? -1) || compare(a, b) : compare);
      for (const entry of group) {
        const card = node('article');
        const visual = node('div');
        visual.className = 'asset-icon';
        const img = node('img');
        img.alt = 'Aperçu de ' + entry.label;
        img.width = img.height = 96;
        img.hidden = true;
        const fallback = node('span', entry.kind === 'Son synthétisé' ? 'AUDIO' : 'APERÇU');
        fallback.className = 'asset-fallback';
        visual.append(fallback, img);
        const body = node('div');
        const title = node('h3', entry.label);
        const id = node('code', entry.id);
        const meta = node('div');
        meta.className = 'asset-meta';
        body.append(title, id, meta);
        card.append(visual, body);
        grid.append(card);
        cards.set(entry.id, { image: img, meta });
        update(entry);
      }
      section.append(grid);
      results.append(section);
    }
    summary.textContent = filtered.length + ' / ' + entries.length + ' entrées · ' + kitAssetIds.length + ' modèles uniques du kit · ' + measured.size + ' aperçus 3D mesurés';
  }

  search.oninput = render;
  family!.onchange = render;
  sort!.onchange = render;
  main.querySelector<HTMLButtonElement>('[data-export]')!.onclick = () => {
    const json = JSON.stringify({ schemaVersion: 1, scope: 'kit natif et contenus locaux visibles', entries: entries.map(({ image: _image, ...entry }) => { void _image; return { ...entry, thumbnail: images.get(entry.id) ?? null }; }) }, null, 2);
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const a = node('a');
    a.href = url; a.download = 'agir-assets.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  function show(entry: Entry, url: string) {
    if (controller.signal.aborted) return;
    images.set(entry.id, url);
    if (entry.preview) {
      entry.stats = thumbnailStats(entry.preview);
      if (entry.stats) measured.add(entry.id);
    }
    update(entry);
  }

  async function load() {
    try {
      for (const picture of await listPictures()) {
        if (!picture.id.startsWith('tex-')) continue;
        entries.push({ id: picture.id, label: picture.label, family: 'Textures locales', kind: 'Image importée', info: ['Stockage navigateur'], image: () => pictureImage(picture.id) });
      }
    } catch { /* IndexedDB may be unavailable; bundled entries remain. */ }
    if (controller.signal.aborted) return;
    updateFamilies();
    render();
    const previews = entries.filter(entry => entry.preview);
    const byPreview = new Map(previews.map(entry => [entry.preview!, entry]));
    for (const entry of previews) {
      const known = pictureOf(entry.preview!);
      if (known) show(entry, known);
    }
    try {
      await renderThumbnails([...byPreview.keys()], (id, url) => {
        const entry = byPreview.get(id);
        if (entry) show(entry, url);
      }, controller.signal);
    } catch { /* A renderer failure must not hide the rest of the library. */ }
    for (const entry of previews) {
      if (!images.has(entry.id)) entry.unavailable = true;
    }
    for (const entry of entries) {
      if (controller.signal.aborted) return;
      if (!entry.image) continue;
      try {
        const source = await entry.image();
        if (!source) continue;
        const canvas = node('canvas');
        canvas.width = canvas.height = 96;
        const factor = Math.min(96 / source.width, 96 / source.height);
        const w = source.width * factor, h = source.height * factor;
        canvas.getContext('2d')?.drawImage(source, (96 - w) / 2, (96 - h) / 2, w, h);
        show(entry, canvas.toDataURL('image/png'));
      } catch { /* Keep metadata if an individual image cannot load. */ }
    }
    if (!controller.signal.aborted) render();
  }

  updateFamilies();
  render();
  void load();
  return () => controller.abort();
}
