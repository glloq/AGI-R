import { kitAssetFor } from '../../content/asset-kit';
import { isConstruction } from '../../content/inspector-profile';
import { kitAssets } from '../../content/kit-catalog';
import type { Entity, Room } from '../../content/room';
import { button, h } from '../terminal-editor/dom';
import { kindIcon, type AssetKind } from './kind';
import type { AssetLibrary } from './persistence';
import { assemblyLabel } from '../assembly-panel';
import { placedAssemblies } from '../../content/assembly-motion';
import { unseenVolume } from '../../content/unseen-volumes';

/**
 * The welcome screen of the Meshs atelier (docs/59 § 4.1), over the view while the asset of the
 * edited tab is empty and untouched: start a piece, an assembly or a mechanism; change an object
 * of the level (its shape, its colours, its UV…); open an asset of « Mes créations », the default
 * kit or an imported model. Gone as soon as the asset has a piece or a first step.
 */
export interface WelcomeActions {
  /** The objects chosen in the room when the atelier opened (LIENS-2): offered first. */
  chosen(): readonly string[];
  start(kind: Exclude<AssetKind, 'empty'>): void;
  entity(entity: Entity): void;
  /** A whole assembly of the level, as one mechanism asset (lot MA-1). */
  assembly(instance: string, members: readonly Entity[]): void;
  open(id: string): void;
  browse(section: 'kit' | 'models' | 'mine' | 'primitives'): void;
  importGlb(): void;
  close(): void;
}

/** Objects of the level whose look is a model (the ones « Ouvrir dans Meshs » opens). */
export function levelObjects(room: Pick<Room, 'entities'> | undefined) {
  return (room?.entities ?? []).filter(entity => !isConstruction(entity) && entity.mechanism?.type !== 'decal' && !unseenVolume(entity));
}

export function mountWelcome(library: AssetLibrary, room: () => Room | undefined, actions: WelcomeActions) {
  const element = h('section', { className: 'mesh-welcome', ariaLabel: 'Accueil de l’atelier Meshs' });
  element.dataset.meshWelcome = '';
  const filter = h('input', { type: 'search', placeholder: 'Chercher un objet du niveau…' });
  filter.setAttribute('aria-label', 'Chercher un objet du niveau');
  const objects = h('div', { className: 'mesh-welcome-list' });
  objects.dataset.meshWelcomeObjects = '';
  filter.oninput = () => drawObjects();

  function card(kind: Exclude<AssetKind, 'empty'>, title: string, text: string) {
    const control = h('button', { type: 'button', className: 'mesh-welcome-card' }, kindIcon(kind), h('strong', { textContent: title }), h('span', { textContent: text }));
    control.dataset.meshWelcomeStart = kind;
    control.onclick = () => actions.start(kind);
    return control;
  }

  function drawObjects() {
    const query = filter.value.trim().toLowerCase();
    const chosen = new Set(actions.chosen());
    const inRoom = levelObjects(room());
    const all = [...inRoom.filter(entity => chosen.has(entity.id)), ...inRoom.filter(entity => !chosen.has(entity.id))];
    // Lot MA-1: the assemblies of the level first (a door with its frame and buttons…), as a whole.
    const groups = placedAssemblies(room()?.entities ?? []).filter(group => group.members.length > 1)
      .map(group => ({ ...group, label: assemblyLabel(group.instance) }))
      .filter(group => !query || `${group.label} assemblage`.toLowerCase().includes(query)).slice(0, 12);
    const wholes = groups.map(group => {
      const control = button('', () => actions.assembly(group.instance, group.members), `Ouvrir l’assemblage « ${group.label} » en mécanisme : ses ${group.members.length} pièces, ce qui bouge en pièce mobile`, { meshWelcomeAssembly: group.instance });
      control.className = 'mesh-welcome-object';
      control.append(h('strong', { textContent: group.label }), h('span', { textContent: group.moving ? 'assemblage animé' : 'assemblage' }));
      return control;
    });
    const shown = all.filter(entity => !query || `${entity.label} ${kitAssets[kitAssetFor(entity)].label}`.toLowerCase().includes(query)).slice(0, 40);
    const picks = shown.filter(entity => chosen.has(entity.id));
    const rows = (list: readonly Entity[]) => list.map(entity => {
      const model = entity.importedModel ? 'modèle importé' : kitAssets[kitAssetFor(entity)].label;
      const control = button('', () => actions.entity(entity), `Modifier le modèle de « ${entity.label} » (forme, couleurs, UV…)`, { meshWelcomeEntity: entity.id });
      control.className = 'mesh-welcome-object';
      control.append(h('strong', { textContent: entity.label }), h('span', { textContent: chosen.has(entity.id) ? `choisi · ${model}` : model }));
      if (chosen.has(entity.id)) control.dataset.meshWelcomeChosen = '';
      return control;
    });
    objects.replaceChildren(...(shown.length || wholes.length ? [...rows(picks), ...wholes, ...rows(shown.filter(entity => !chosen.has(entity.id)))] : [h('p', { className: 'mesh-empty', textContent: all.length ? 'Aucun objet ne correspond.' : 'Le niveau n’a pas encore d’objet à modifier.' })]));
    filter.hidden = all.length < 8;
  }

  function draw() {
    const recent = [...library.list].sort((a, b) => b.asset.updatedAt.localeCompare(a.asset.updatedAt)).slice(0, 6);
    const mine = recent.length
      ? recent.map(record => {
        const control = button('', () => actions.open(record.id), `Ouvrir « ${record.asset.label} » (révision ${record.asset.revision})`, { meshWelcomeOpen: record.id });
        control.className = 'mesh-welcome-object';
        control.append(record.picture ? h('img', { src: record.picture, alt: '', width: 28, height: 28 }) : h('span', { className: 'mesh-thumb' }), h('strong', { textContent: record.asset.label }));
        return control;
      })
      : [h('p', { className: 'mesh-empty', textContent: 'Rien d’enregistré pour l’instant.' })];
    const close = button('×', () => actions.close(), 'Fermer l’accueil (il revient dans un nouvel onglet vide)', { meshWelcomeClose: '' });
    close.className = 'mesh-welcome-close';
    element.replaceChildren(close,
      h('div', { className: 'mesh-welcome-column' },
        h('h3', { textContent: 'Créer' }),
        card('piece', 'Une pièce', 'Une forme de départ (cube, cylindre, profilé…), à modeler et peindre.'),
        card('assembly', 'Un assemblage', 'Plusieurs pièces, éléments du kit ou de vos créations, placés ensemble.'),
        card('mechanism', 'Un mécanisme', 'Un assemblage avec des pièces qui tournent ou coulissent, et leurs animations.'),
        h('div', { className: 'mesh-welcome-links' },
          button('Importer un GLB…', () => actions.importGlb(), 'Un modèle de Blender ou d’un autre outil, en asset éditable', { meshWelcomeImport: '' }))),
      h('div', { className: 'mesh-welcome-column' },
        h('h3', { textContent: 'Modifier un objet du niveau' }),
        h('p', { className: 'mesh-welcome-hint', textContent: 'Sa forme, sa peinture, ses couleurs, ses UV. Vous choisirez ensuite : cet objet seul ou tous ceux qui ont le même modèle.' }),
        filter, objects),
      h('div', { className: 'mesh-welcome-column' },
        h('h3', { textContent: 'Ouvrir' }),
        h('h4', { textContent: 'Mes créations récentes' }),
        h('div', { className: 'mesh-welcome-list' }, ...mine),
        h('div', { className: 'mesh-welcome-links' },
          button('Kit par défaut', () => actions.browse('kit'), 'Les éléments du kit AGI-R, dans la bibliothèque (une copie éditable)', { meshWelcomeBrowse: 'kit' }),
          button('Modèles importés', () => actions.browse('models'), 'Les modèles du catalogue, dans la bibliothèque (une copie éditable)', { meshWelcomeBrowse: 'models' }),
          button('Toutes mes créations', () => actions.browse('mine'), '« Mes créations », dans la bibliothèque', { meshWelcomeBrowse: 'mine' }))),
    );
    drawObjects();
  }

  return { element, draw };
}
