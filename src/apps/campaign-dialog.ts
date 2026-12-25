import './campaign-dialog.css';
import {
  addLevel, campaignId, compileDraft, draftFromPackage, draftFromZip, draftManifest, emptyDraft, exitsOf, moveLevel, removeLevel, setRoute,
  type CampaignDraft, type DraftLevel,
} from '../content/campaign-draft';
import { openLevel } from '../content/level-loader';
import { readRoom } from '../content/room-migrations';
import { describeError } from '../content/validation-messages';
import { Journey } from '../runtime/journey';
import { el } from './dom';
import { download } from './layout';
import { embedLine, folderAddress, hostedGame } from './hosted-game';

/** « Fermer » of the window, with its stable hook (`data-close`, docs/114). */
const closeButton = () => {
  const close = el('button', {}, 'Fermer');
  close.dataset.close = '';
  return close;
};

/**
 * « Assembler le jeu » (ADR 0104): the Studio turns levels into the game the players get. The
 * author adds levels (the room being edited, level files, a game package), chooses where the visit
 * starts, where each exit leads and, optionally, the goal; the check is the game's own (`Journey`).
 * « Exporter le jeu » writes the levels and the engine as one `.zip` that goes into any folder of any
 * site, and the window gives the line that shows it in a page (docs/184, ADR 0256). « Niveaux seuls »
 * writes the package (ADR 0103) without the engine.
 */
export interface CampaignDialogContext {
  /** The level being edited or played in the Studio, with the imported resources it uses. */
  readonly currentLevel: () => Promise<DraftLevel | undefined>;
  /** Models shipped with every AGI-R (never written into a package). */
  readonly shipped: (id: string) => boolean;
}

const ADDRESS_KEY = 'agi-r-embed-address';

const parseSpawn = (text: string) => {
  const values = text.split(/[;,\s]+/).filter(Boolean).map(Number);
  return values.length === 3 && values.every(Number.isFinite) ? values as [number, number, number] : undefined;
};

export function mountCampaignDialog(host: HTMLElement, context: CampaignDialogContext) {
  let draft: CampaignDraft = emptyDraft();
  const dialog = el('dialog', { className: 'studio-modal campaign-dialog' });
  dialog.setAttribute('aria-label', 'Assembler le jeu');
  dialog.dataset.campaignDialog = '';
  const status = el('p', { className: 'hint', role: 'status' });
  status.dataset.campaignStatus = '';
  const check = el('p', { className: 'campaign-check' });
  check.dataset.campaignCheck = '';
  const title = el('input', { type: 'text', maxLength: 80, value: draft.title });
  title.dataset.campaignTitle = '';
  const idText = el('code');
  // DP9 (ADR 0105): the earlier versions whose saves this one resumes.
  const migrates = el('input', { type: 'text', size: 30, placeholder: 'complexe-r01-v1, …', title: 'Identifiants des versions précédentes de ce jeu dont les sauvegardes sont reprises (séparés par des virgules)' });
  migrates.dataset.campaignMigrates = '';
  const levels = el('div', { className: 'campaign-levels' });
  // Folded until a game has one: what every game needs, its levels and the export, stays in view.
  const goalFields = el('div', { className: 'level-columns' });
  const goal = el('details', { className: 'campaign-goal' }, el('summary', {}, 'Fin du jeu…'), goalFields);
  const files = el('input', { type: 'file', accept: '.agir,.json,application/json', multiple: true, hidden: true });
  files.dataset.campaignFiles = '';
  const archive = el('input', { type: 'file', accept: '.zip,application/zip', hidden: true });
  archive.dataset.campaignZip = '';
  const hostButton = el('button', { type: 'button', className: 'campaign-host' }, 'Exporter le jeu (.zip)');
  hostButton.dataset.campaignHost = '';
  const exportButton = el('button', { type: 'button', title: 'Sans le moteur : pour le dossier game/ d’un jeu déjà en ligne' }, 'Niveaux seuls (.zip)');
  exportButton.dataset.campaignExport = '';
  // Where the author will put the game, kept from one visit to the next, and the line made from it.
  const address = el('input', { type: 'text', size: 34, placeholder: 'https://mon-site.fr/jeu/', spellcheck: false });
  address.dataset.campaignAddress = '';
  try { address.value = localStorage.getItem(ADDRESS_KEY) ?? ''; } catch { /* storage refused */ }
  const line = el('textarea', { readOnly: true, rows: 3, spellcheck: false });
  line.dataset.campaignLine = '';
  line.setAttribute('aria-label', 'Ligne à coller dans la page');
  line.onfocus = () => line.select();
  const copy = el('button', { type: 'button' }, 'Copier');
  copy.dataset.campaignCopy = '';

  const action = (label: string, data: string, run: () => void | Promise<void>, tip = '') => {
    const node = el('button', { type: 'button', title: tip }, label);
    node.dataset[data] = '';
    node.onclick = () => void Promise.resolve(run()).catch(error => { status.textContent = describeError(error); });
    return node;
  };

  /** The level open in the Lab taken in this game from here: brought up to date each time the window opens. */
  let current: string | undefined;
  async function addCurrent() {
    const level = await context.currentLevel();
    if (!level) throw new Error('Aucun niveau ouvert.');
    current = level.room.id;
    update(addLevel(draft, level), `« ${level.room.title} », ouvert dans le Lab, est dans le jeu.`);
  }
  /** A game begins with the level open, and never exports an older state of it (docs/190). */
  async function takeCurrent() {
    const before = draft;
    if (before.levels.length && !before.levels.some(level => level.room.id === current)) return;
    const level = await context.currentLevel();
    // Something else opened or chosen meanwhile: the author's choice stays.
    if (!level || draft !== before || (before.levels.length && level.room.id !== current)) return;
    current = level.room.id;
    update(addLevel(before, level), `« ${level.room.title} », ouvert dans le Lab, est dans le jeu.`);
  }

  dialog.append(
    el('h2', {}, 'Assembler le jeu'),
    el('p', { className: 'hint' }, 'Les niveaux du jeu, le niveau de départ et où mène chaque sortie. « Exporter le jeu » écrit un .zip complet, à mettre dans n’importe quel dossier de votre site.'),
    el('div', { className: 'level-columns' },
      el('label', {}, 'Titre du jeu ', title),
      el('details', {}, el('summary', {}, 'Sauvegardes des joueurs'),
        el('p', { className: 'hint' }, 'Identifiant des sauvegardes : ', idText),
        el('label', {}, 'Reprend les sauvegardes de ', migrates))),
    el('p', { className: 'actions' },
      action('Ajouter le niveau en cours', 'campaignAddCurrent', addCurrent),
      action('Ajouter des fichiers de niveau…', 'campaignAddFiles', () => files.click(), 'Niveaux exportés (.agir ou .json), lus et vérifiés comme « Charger »'),
      action('Ouvrir un jeu (.zip)…', 'campaignOpenZip', () => archive.click(), 'Un jeu exporté ici, pour le modifier'),
      action('Ouvrir le jeu publié', 'campaignOpenPublished', openPublished, 'Le jeu servi par ce site (dossier game/)')),
    files, archive, levels, goal, check,
    el('p', { className: 'actions' }, hostButton, exportButton),
    status,
    el('div', { className: 'campaign-embed' },
      el('h3', {}, 'Afficher le jeu dans une page'),
      el('label', {}, 'Adresse du dossier où vous mettez le jeu ', address),
      el('div', { className: 'campaign-line' }, line, copy),
      el('p', { className: 'hint' }, 'Collez cette ligne dans la div de votre page. Le joueur clique dans le jeu pour que le clavier réponde.')),
    el('form', { method: 'dialog' }, closeButton()),
  );
  host.append(dialog);

  title.oninput = () => {
    draft = { ...draft, title: title.value.trim() || 'Mon jeu', id: campaignId(title.value.trim() || 'Mon jeu') };
    render();
  };
  migrates.onchange = () => {
    const ids = [...new Set(migrates.value.split(/[,;\s]+/).map(id => id.trim()).filter(Boolean))];
    update({ ...draft, migratesFrom: ids }, ids.length ? `Reprend les sauvegardes de : ${ids.join(', ')}.` : 'Ne reprend aucune ancienne sauvegarde.');
  };
  files.onchange = async () => {
    const chosen = [...files.files ?? []];
    files.value = '';
    try {
      for (const file of chosen) {
        const level = openLevel(new Uint8Array(await file.arrayBuffer()), readRoom);
        draft = addLevel(draft, level);
      }
      update(draft, `${chosen.length} niveau(x) ajouté(s).`);
    } catch (error) {
      status.textContent = describeError(error);
      render();
    }
  };
  archive.onchange = async () => {
    const chosen = archive.files?.[0];
    archive.value = '';
    if (!chosen) return;
    try {
      update(draftFromZip(new Uint8Array(await chosen.arrayBuffer()), readRoom), `Jeu « ${chosen.name} » ouvert.`);
    } catch (error) {
      status.textContent = describeError(error);
    }
  };
  async function openPublished() {
    const base = new URL('game/', new URL(import.meta.env.BASE_URL, location.href));
    const fetchBytes = async (path: string) => {
      const response = await fetch(new URL(path, base));
      if (!response.ok) throw new Error(`Jeu publié introuvable (${path}, ${response.status}).`);
      return new Uint8Array(await response.arrayBuffer());
    };
    const manifest = await fetchBytes('campaign.json');
    const entries = (JSON.parse(new TextDecoder().decode(manifest)) as { levels?: { file?: unknown }[] }).levels ?? [];
    const contents = new Map<string, Uint8Array>([['campaign.json', manifest]]);
    for (const entry of entries) {
      // Only files of the game folder (the package schema checks the rest once all are read).
      if (typeof entry.file !== 'string' || !/^levels\/[a-z][a-z0-9-]{0,63}\.(json|agir)$/.test(entry.file)) throw new Error('Jeu publié : nom de niveau refusé.');
      contents.set(entry.file, await fetchBytes(entry.file));
    }
    update(draftFromPackage(contents, readRoom), 'Jeu publié ouvert : ses niveaux, son départ et ses liaisons.');
  }
  /** The line for the address typed; undefined when the address cannot be one of a site. */
  function showLine() {
    const folder = folderAddress(address.value);
    line.value = folder ? embedLine(folder, draft.title) : 'Adresse refusée : elle commence par https:// ou par le nom du dossier.';
    copy.disabled = !folder;
    return folder ? line.value : undefined;
  }
  address.oninput = () => {
    showLine();
    try { localStorage.setItem(ADDRESS_KEY, address.value); } catch { /* this visit only */ }
  };
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(line.value);
      status.textContent = 'Ligne copiée.';
    } catch {
      line.focus();
      line.select();
      status.textContent = 'Ligne sélectionnée : copiez-la avec Ctrl + C.';
    }
  };

  async function exportGame(hosted: boolean) {
    hostButton.disabled = exportButton.disabled = true;
    status.textContent = 'Export du jeu…';
    try {
      const { gameImage } = await import('../loading/game-images');
      const compiled = await compileDraft(draft, { prepareImage: gameImage, shipped: context.shipped });
      const { report } = compiled;
      let { zip } = compiled;
      const kb = (bytes: number) => `${(bytes / 1024).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} ko`;
      let engine = '';
      if (hosted) {
        const site = new URL(import.meta.env.BASE_URL, location.href);
        const game = await hostedGame({
          title: draft.title, line: showLine() ?? embedLine('jeu/', draft.title), files: compiled.files, rooms: compiled.rooms, capabilities: compiled.manifest.campaign.capabilities,
          read: async path => {
            // The files of the build are named by their content; the page and the list are not.
            const response = await fetch(new URL(path, site), path.startsWith('assets/') ? {} : { cache: 'no-cache' });
            if (!response.ok) throw new Error(`Fichier du moteur introuvable (${path}, ${response.status}) : rechargez le Lab, puis réessayez.`);
            return new Uint8Array(await response.arrayBuffer());
          },
        });
        zip = game.zip;
        engine = `, dont ${kb(game.engine)} de moteur`;
      }
      download(`${draft.id}${hosted ? '' : '-niveaux'}.zip`, zip as Uint8Array<ArrayBuffer>, 'application/zip');
      const reduced = report.flatMap(level => level.reduced);
      const sealed = report.flatMap(level => level.sealed);
      const missing = report.reduce((sum, level) => sum + level.missing, 0);
      status.textContent = `${hosted ? 'Jeu' : 'Niveaux de'} « ${draft.title} » ${hosted ? 'exporté' : 'exportés'} : ${report.length} niveau(x), ${kb(zip.byteLength)}${engine}${reduced.length ? ` ; images réduites, lisibilité à vérifier : ${reduced.join(', ')}` : ''}${sealed.length ? ` ; pièces que rien n’ouvre, non exportées : ${sealed.join(', ')}` : ''}${missing ? ` ; ${missing} ressource(s) absente(s) : dessinée(s) avec le motif de secours` : ''}.`;
    } catch (error) {
      status.textContent = describeError(error);
    } finally {
      render();
    }
  }
  hostButton.onclick = () => void exportGame(true);
  exportButton.onclick = () => void exportGame(false);

  function update(next: CampaignDraft, message: string) {
    draft = next;
    title.value = draft.title;
    status.textContent = message;
    render();
  }

  /** The game's own check: the runtime builds the visit as a player would start it. */
  function verify(): string | undefined {
    if (!draft.levels.length) return 'Ajoutez au moins un niveau.';
    try {
      new Journey(draft.levels.map(level => level.room), draftManifest(draft));
      return undefined;
    } catch (error) {
      return describeError(error);
    }
  }

  function render() {
    idText.textContent = draft.id;
    migrates.value = draft.migratesFrom.join(', ');
    const ids = draft.levels.map(level => level.room.id);
    const roomOption = (id: string, selected: string) => el('option', { value: id, selected: id === selected }, `${draft.levels.find(level => level.room.id === id)!.room.title} (${id})`);
    levels.replaceChildren(draft.levels.length ? el('table', {},
      el('thead', {}, el('tr', {}, ...['Départ', 'Niveau', 'Sorties', ''].map(text => el('th', {}, text)))),
      el('tbody', {}, ...draft.levels.map((level, index) => {
        const room = level.room;
        const start = el('input', { type: 'radio', name: 'campaign-entry', checked: draft.entry === room.id, title: 'La visite commence ici' });
        start.setAttribute('aria-label', `Départ : ${room.title}`);
        start.onchange = () => update({ ...draft, entry: room.id }, `Départ : « ${room.title} ».`);
        const exits = exitsOf(room).map(exit => {
          const route = draft.routes.find(item => item.from === room.id && item.exit === exit.id);
          const target = el('select', {}, el('option', { value: '' }, '— nulle part —'), ...ids.filter(id => id !== room.id).map(id => roomOption(id, route?.to ?? '')));
          target.dataset.campaignRoute = `${room.id}/${exit.id}`;
          target.setAttribute('aria-label', `Destination de « ${exit.label} » (${room.id})`);
          target.onchange = () => update(setRoute(draft, room.id, exit.id, target.value), target.value ? `« ${exit.label} » mène à ${target.value}.` : `« ${exit.label} » ne mène nulle part.`);
          const spawn = el('input', { type: 'text', size: 10, value: route ? route.spawn.join(', ') : '', disabled: !route, title: 'Point d’arrivée x, y, z dans le niveau de destination' });
          spawn.dataset.campaignSpawn = `${room.id}/${exit.id}`;
          spawn.setAttribute('aria-label', `Arrivée de « ${exit.label} » (${room.id})`);
          spawn.onchange = () => {
            const point = parseSpawn(spawn.value);
            if (!route || !point) return render();
            update(setRoute(draft, room.id, exit.id, route.to, point), `Arrivée de « ${exit.label} » : ${point.join(', ')}.`);
          };
          return el('div', { className: 'campaign-exit' }, `${exit.label} → `, target, ' arrivée ', spawn);
        });
        const row = el('tr', {},
          el('td', {}, start),
          el('td', {}, el('strong', {}, room.title), el('br'), el('code', {}, room.id), level.images.length || level.models.length ? el('span', { className: 'hint' }, ` · ${level.images.length} image(s), ${level.models.length} modèle(s)`) : ''),
          el('td', {}, ...(exits.length ? exits : [el('span', { className: 'hint' }, 'Aucune sortie')])),
          el('td', {},
            action('↑', 'campaignUp', () => update(moveLevel(draft, room.id, -1), ''), 'Monter'),
            action('↓', 'campaignDown', () => update(moveLevel(draft, room.id, 1), ''), 'Descendre'),
            action('Retirer', 'campaignRemove', () => update(removeLevel(draft, room.id), `« ${room.title} » retiré.`))),
        );
        row.dataset.campaignLevel = room.id;
        row.querySelector<HTMLButtonElement>('[data-campaign-up]')!.disabled = index === 0;
        row.querySelector<HTMLButtonElement>('[data-campaign-down]')!.disabled = index === draft.levels.length - 1;
        return row;
      }))) : el('p', { className: 'hint' }, 'Aucun niveau : ajoutez le niveau en cours, des fichiers de niveau, ou ouvrez un jeu.'));

    // The goal: an object of a room whose active signal ends the game, and the message then shown.
    const goalRoom = el('select', {}, el('option', { value: '' }, '— pas d’objectif —'), ...ids.map(id => roomOption(id, draft.goal?.room ?? '')));
    goalRoom.dataset.campaignGoalRoom = '';
    const candidates = draft.levels.find(level => level.room.id === draft.goal?.room)?.room.entities.filter(entity => entity.mechanism) ?? [];
    const goalEntity = el('select', { disabled: !draft.goal }, ...candidates.map(entity => el('option', { value: entity.id, selected: entity.id === draft.goal?.entity }, `${entity.label} (${entity.id})`)));
    goalEntity.dataset.campaignGoalEntity = '';
    const message = el('input', { type: 'text', maxLength: 160, disabled: !draft.goal, value: draft.goal?.message ?? '', placeholder: 'Message de fin' });
    message.dataset.campaignGoalMessage = '';
    const setGoal = (room: string, entity: string, text: string) => {
      const entities = draft.levels.find(level => level.room.id === room)?.room.entities.filter(item => item.mechanism) ?? [];
      const kept = entities.some(item => item.id === entity) ? entity : entities[0]?.id;
      update({ ...draft, goal: room && kept ? { room, entity: kept, message: text || 'Jeu terminé. Merci d’avoir joué.' } : undefined }, '');
    };
    goalRoom.onchange = () => setGoal(goalRoom.value, draft.goal?.entity ?? '', draft.goal?.message ?? '');
    goalEntity.onchange = () => setGoal(goalRoom.value, goalEntity.value, message.value);
    message.onchange = () => setGoal(goalRoom.value, goalEntity.value, message.value);
    if (draft.goal) goal.open = true;
    goalFields.replaceChildren(el('label', {}, 'Niveau ', goalRoom), el('label', {}, 'Objet actif ', goalEntity), el('label', {}, 'Message ', message));

    const problem = verify();
    check.textContent = problem ? `À corriger : ${problem}` : `✓ Jeu prêt : ${draft.levels.length} niveau(x), ${draftManifest(draft).routes.length} liaison(s), départ « ${draft.entry} ».`;
    check.dataset.state = problem ? 'invalid' : 'valid';
    hostButton.disabled = exportButton.disabled = problem !== undefined;
    showLine();
  }

  render();
  return {
    open() {
      render();
      dialog.showModal();
      void takeCurrent().catch(error => { status.textContent = describeError(error); });
    },
  };
}

