import type { Entity } from '../content/room';
import { artworkIds, artworkNames, faces, markingSymbols, surfaceMaterials, type Face } from '../content/surface-materials';
import { faceSurface } from '../rendering/surfaces/geometry';
import { kitColliders } from '../content/asset-kit';

/** A selectable imported texture (E4) or room light (decal reveal). */
export interface Choice { readonly id: string; readonly label: string }

const faceNames: Record<Face, string> = {
  top: 'Dessus', bottom: 'Dessous', north: 'Nord (−Z)', south: 'Sud (+Z)', east: 'Est (+X)', west: 'Ouest (−X)',
};
export const symbolNames: Record<(typeof markingSymbols)[number], string> = {
  arrow: 'Flèche', circle: 'Cercle', cross: 'Croix', triangle: 'Triangle', square: 'Carré',
  star: 'Étoile', eye: 'Œil', key: 'Clé', bolt: 'Éclair', wave: 'Onde',
};
const facingNames = { '+x': 'Vers +X', '-x': 'Vers −X', '+y': 'Vers le haut', '-y': 'Vers le bas', '+z': 'Vers +Z', '-z': 'Vers −Z' };

/**
 * Surface and marking fields shared by the Studio inspector and the Sandbox edit panel: same
 * markup, same rules, so both editors produce identical documents.
 */
export const entityFieldsMarkup = `
  <label class="inline" data-colliders-label hidden><input data-colliders type="checkbox"> Plateau et pieds : le robot passe dessous</label>
  <fieldset class="entity-surface" data-surface-fields>
    <legend>Matériau des faces</legend>
    <label>Faces <select data-surface-face></select></label>
    <label>Matériau <select data-surface-material></select></label>
    <div class="studio-dimensions">
      <label>Teinte <input data-surface-tint type="color" value="#ffffff"></label>
      <label>Motif (m) <input data-surface-scale type="number" min="0.05" max="20" step="0.05"></label>
    </div>
  </fieldset>
  <fieldset class="entity-decal" data-decal-fields hidden>
    <legend>Marquage peint</legend>
    <label>Orientation <select data-decal-facing></select></label>
    <label>Contenu <select data-decal-content>
      <option value="text">Texte</option><option value="symbol">Symbole</option><option value="texture">Texture importée</option>
      <option value="artwork">Œuvre (affiche, tableau, photo, plan)</option><option value="document">Document</option>
    </select></label>
    <label data-decal-artwork-label>Œuvre <select data-decal-artwork></select></label>
    <label data-decal-frame-label>Cadre <select data-decal-frame>
      <option value="none">Sans</option><option value="thin">Fin</option><option value="wood">Bois</option><option value="metal">Métal</option><option value="paper">Papier</option>
    </select></label>
    <label data-decal-title-label>Titre du document <input data-decal-title maxlength="40"></label>
    <label data-decal-lines-label>Lignes du document <textarea data-decal-lines rows="4" maxlength="740"></textarea></label>
    <label data-decal-text-label>Texte <input data-decal-text maxlength="24"></label>
    <label data-decal-symbol-label>Symbole <select data-decal-symbol></select></label>
    <label data-decal-texture-label>Texture <select data-decal-texture></select></label>
    <label>Visibilité <select data-decal-reveal>
      <option value="always">Toujours visible</option>
      <option value="robot-lamp">Sous la lampe du robot</option>
      <option value="light">Sous une lampe de la salle</option>
    </select></label>
    <label data-decal-light-label>Lampe <select data-decal-light></select></label>
    <label class="inline"><input data-decal-clue type="checkbox"> Indice nécessaire (jamais réduit)</label>
  </fieldset>
`;

export function mountEntityFields(root: HTMLElement, textures: () => readonly Choice[], lights: () => readonly Choice[]) {
  const q = <T extends Element>(selector: string) => root.querySelector<T>(selector)!;
  const face = q<HTMLSelectElement>('[data-surface-face]');
  const material = q<HTMLSelectElement>('[data-surface-material]');
  const tint = q<HTMLInputElement>('[data-surface-tint]');
  const scale = q<HTMLInputElement>('[data-surface-scale]');
  const decalFields = q<HTMLFieldSetElement>('[data-decal-fields]');
  const surfaceFields = q<HTMLFieldSetElement>('[data-surface-fields]');
  const facing = q<HTMLSelectElement>('[data-decal-facing]');
  const content = q<HTMLSelectElement>('[data-decal-content]');
  const text = q<HTMLInputElement>('[data-decal-text]');
  const symbol = q<HTMLSelectElement>('[data-decal-symbol]');
  const texture = q<HTMLSelectElement>('[data-decal-texture]');
  const reveal = q<HTMLSelectElement>('[data-decal-reveal]');
  const light = q<HTMLSelectElement>('[data-decal-light]');
  const clue = q<HTMLInputElement>('[data-decal-clue]');
  const artwork = q<HTMLSelectElement>('[data-decal-artwork]');
  const frame = q<HTMLSelectElement>('[data-decal-frame]');
  const docTitle = q<HTMLInputElement>('[data-decal-title]');
  const docLines = q<HTMLTextAreaElement>('[data-decal-lines]');
  for (const id of artworkIds) artwork.add(new Option(artworkNames[id], id));
  const colliders = q<HTMLInputElement>('[data-colliders]');
  const collidersLabel = q<HTMLLabelElement>('[data-colliders-label]');
  face.add(new Option('Toutes les faces', ''));
  for (const name of faces) face.add(new Option(faceNames[name], name));
  for (const [value, label] of Object.entries(facingNames)) facing.add(new Option(label, value));
  for (const name of markingSymbols) symbol.add(new Option(symbolNames[name], name));
  let entity: Entity | undefined;

  function fillMaterials(selected: string, allowNone: string) {
    material.replaceChildren(new Option(allowNone, ''));
    for (const [id, info] of Object.entries(surfaceMaterials)) material.add(new Option(info.label, id));
    for (const choice of textures()) material.add(new Option(`Texture · ${choice.label}`, choice.id));
    if (selected && ![...material.options].some(option => option.value === selected)) material.add(new Option(`Texture absente · ${selected}`, selected));
    material.value = selected;
  }

  function showSurface() {
    const target = face.value as Face | '';
    const surface = entity?.surface;
    if (!target) {
      fillMaterials(surface?.material ?? '', 'Couleur unie (kit)');
      tint.value = surface?.tint ?? '#ffffff';
      scale.value = surface?.scale !== undefined ? String(surface.scale) : '';
    } else {
      const override = surface?.faces?.[target];
      fillMaterials(override?.material ?? '', surface ? 'Comme les autres faces' : 'Aucun (choisir d’abord « Toutes les faces »)');
      const effective = entity ? faceSurface(entity, target) : undefined;
      tint.value = override?.tint ?? effective?.tint ?? '#ffffff';
      scale.value = override?.scale !== undefined ? String(override.scale) : '';
    }
    scale.placeholder = material.value && Object.hasOwn(surfaceMaterials, material.value)
      ? String(surfaceMaterials[material.value as keyof typeof surfaceMaterials].tile) : '1';
  }

  function syncDecal() {
    const kind = content.value;
    q<HTMLLabelElement>('[data-decal-text-label]').hidden = kind !== 'text';
    q<HTMLLabelElement>('[data-decal-symbol-label]').hidden = kind !== 'symbol';
    q<HTMLLabelElement>('[data-decal-texture-label]').hidden = kind !== 'texture';
    q<HTMLLabelElement>('[data-decal-artwork-label]').hidden = kind !== 'artwork';
    q<HTMLLabelElement>('[data-decal-frame-label]').hidden = kind !== 'artwork';
    q<HTMLLabelElement>('[data-decal-title-label]').hidden = kind !== 'document';
    q<HTMLLabelElement>('[data-decal-lines-label]').hidden = kind !== 'document';
    q<HTMLLabelElement>('[data-decal-light-label]').hidden = reveal.value !== 'light';
  }

  face.onchange = showSurface;
  material.onchange = () => {
    if (material.value && Object.hasOwn(surfaceMaterials, material.value)) {
      scale.placeholder = String(surfaceMaterials[material.value as keyof typeof surfaceMaterials].tile);
    }
  };
  content.onchange = reveal.onchange = syncDecal;

  return {
    /** Shows the fields of an entity (or clears them). */
    load(next: Entity | undefined) {
      entity = next;
      const mechanism = next?.mechanism;
      const isDecal = mechanism?.type === 'decal';
      decalFields.hidden = !isDecal;
      const preset = next?.model && next.solid && !next.mechanism ? kitColliders(next.model, next.size) : undefined;
      collidersLabel.hidden = !preset;
      colliders.checked = Boolean(next?.colliders);
      surfaceFields.hidden = !next || isDecal || next.shape === 'ramp';
      for (const element of root.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-surface-fields] :is(input,select)')) element.disabled = !next;
      showSurface();
      texture.replaceChildren(...textures().map(choice => new Option(choice.label, choice.id)));
      light.replaceChildren(...lights().map(choice => new Option(choice.label, choice.id)));
      if (isDecal) {
        facing.value = mechanism.facing;
        content.value = mechanism.content;
        text.value = mechanism.text ?? '';
        symbol.value = mechanism.symbol ?? 'arrow';
        if (mechanism.texture && ![...texture.options].some(option => option.value === mechanism.texture)) {
          texture.add(new Option(`Texture absente · ${mechanism.texture}`, mechanism.texture));
        }
        texture.value = mechanism.texture ?? texture.options[0]?.value ?? '';
        reveal.value = mechanism.reveal;
        artwork.value = mechanism.artwork ?? 'landscape';
        frame.value = mechanism.frame;
        docTitle.value = mechanism.document?.title ?? 'Note';
        docLines.value = mechanism.document?.lines.join('\n') ?? '';
        light.value = mechanism.light ?? light.options[0]?.value ?? '';
        clue.checked = mechanism.clue;
      }
      syncDecal();
    },
    /** Applies the fields to an entity; the result still goes through room validation. */
    apply(target: Entity): Entity {
      let next: Entity = { ...target };
      const faceName = face.value as Face | '';
      const chosenScale = scale.value === '' ? undefined : scale.valueAsNumber;
      const chosenTint = tint.value.toLowerCase() === '#ffffff' ? undefined : tint.value;
      if (!surfaceFields.hidden) {
        if (!faceName) {
          if (!material.value) delete next.surface;
          else next.surface = { ...next.surface, material: material.value, tint: chosenTint, scale: chosenScale };
        } else if (next.surface) {
          const facesNow = { ...next.surface.faces };
          if (!material.value) delete facesNow[faceName];
          else facesNow[faceName] = { material: material.value, tint: chosenTint, scale: chosenScale };
          next.surface = { ...next.surface, faces: Object.keys(facesNow).length ? facesNow : undefined };
        }
      }
      if (!collidersLabel.hidden && next.model) {
        const preset = kitColliders(next.model, next.size);
        if (colliders.checked && preset) next.colliders = preset;
        else delete next.colliders;
      }
      if (next.mechanism?.type === 'decal') {
        const kind = content.value as 'text' | 'symbol' | 'texture' | 'artwork' | 'document';
        next.mechanism = {
          type: 'decal', facing: facing.value as typeof next.mechanism.facing, content: kind,
          text: kind === 'text' ? text.value : undefined,
          symbol: kind === 'symbol' ? symbol.value as (typeof markingSymbols)[number] : undefined,
          texture: kind === 'texture' ? texture.value || undefined : undefined,
          artwork: kind === 'artwork' ? artwork.value as (typeof artworkIds)[number] : undefined,
          frame: kind === 'artwork' ? frame.value as 'none' : 'none',
          document: kind === 'document' ? { title: docTitle.value.trim() || 'Note', lines: docLines.value.split('\n').slice(0, 12).map(line => line.slice(0, 60)) } : undefined,
          clue: clue.checked,
          reveal: reveal.value as 'always' | 'robot-lamp' | 'light',
          light: reveal.value === 'light' ? light.value || undefined : undefined,
        };
      }
      next = JSON.parse(JSON.stringify(next)) as Entity;
      return next;
    },
  };
}
