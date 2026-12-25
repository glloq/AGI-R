import { levelReach } from '../content/level-reach';
import { levelReview } from '../content/level-review';
import type { Room } from '../content/room';
import { el, hint } from './dom';
import './export-reach.css';

/**
 * « Exporter » says before the export what « Exporter pour le jeu » leaves out because nobody can
 * ever reach it (docs/157), why, and keeps it on request: each « Garder » is written in the document
 * (`settings.exportKeep`), undone like any change. The level itself is never cut.
 */
export function renderExportReach(host: HTMLElement, room: Room, commit: ((room: Room) => boolean) | undefined) {
  const reach = levelReach(room);
  const kept = room.settings?.exportKeep ?? [];
  const entities = new Map(room.entities.map(entity => [entity.id, entity]));
  const labels = new Map([...room.entities.map(entity => [entity.id, entity.label] as const), ...(room.floorPlan?.rooms ?? []).map(item => [item.id, item.label] as const)]);
  const listed = new Set(reach.rooms.flatMap(item => item.objects));
  // The walls and floors the plan made go with their room: only the author's own objects are named.
  const alone = [...reach.entities].filter(id => !listed.has(id) && !entities.get(id)!.structure);
  // A room or an object deleted since is no longer asked for.
  const forced = kept.filter(id => labels.has(id));
  const total = reach.entities.size;
  host.dataset.sealed = String(reach.rooms.length);
  if (!total && !reach.reactions.size && !forced.length) return host.replaceChildren();

  const line = (id: string, text: string, keep: boolean) => {
    const box = el('input', { type: 'checkbox', checked: keep, disabled: !commit, title: commit ? 'Cochée : reste dans le jeu exporté' : 'Ouvrez l’éditeur pour choisir ce qui reste' });
    box.dataset.exportKeep = id;
    box.onchange = () => {
      const exportKeep = box.checked ? [...new Set([...forced, id])] : forced.filter(item => item !== id);
      const { exportKeep: _before, ...settings } = room.settings ?? {};
      void _before;
      const next = { ...settings, ...(exportKeep.length ? { exportKeep } : {}) } as NonNullable<Room['settings']>;
      const { settings: _settings, ...rest } = room;
      void _settings;
      if (!commit?.(Object.keys(next).length ? { ...rest, settings: next } : rest as Room)) box.checked = !box.checked;
    };
    return el('li', {}, el('label', {}, box, ' Garder'), ' ', el('strong', {}, labels.get(id) ?? id), ` : ${text}`);
  };
  const objects = (ids: readonly string[]) => ids.length ? ` ${ids.length} objet(s) : ${ids.slice(0, 6).map(id => labels.get(id)).join(', ')}${ids.length > 6 ? '…' : ''}.` : '';
  const reactions = (room.reactions ?? []).filter(reaction => reach.reactions.has(reaction.id)).map(reaction => `« ${reaction.label} »`);
  host.replaceChildren(
    el('p', {}, el('strong', {}, total ? `Hors du jeu exporté : ${total} objet(s) que le joueur ne peut ni atteindre ni voir` : 'Tout le niveau part dans le jeu exporté')),
    el('ul', {},
      ...reach.rooms.map(item => line(item.id, `${item.reason}${objects(item.objects)}`, false)),
      ...alone.map(id => line(id, 'enfermé derrière des murs que rien n’ouvre.', false)),
      ...forced.map(id => line(id, 'gardé à votre demande.', true))),
    ...(reactions.length ? [el('p', {}, `Réaction(s) qui ne peuvent jamais se déclencher, retirée(s) aussi : ${reactions.join(', ')}.`)] : []),
    hint('Le niveau du Lab n’est pas modifié. « Exporter le niveau » garde toujours tout.'),
  );
}

/**
 * What « À vérifier » still says about the level, before it leaves the Lab (FINITION-1, docs/190): a
 * level nothing ends could be exported with « Tout va bien ». It says so, it never prevents the export.
 */
export function renderExportReview(host: HTMLElement, room: Room, open: (() => void) | undefined) {
  const items = levelReview(room);
  host.dataset.review = String(items.length);
  if (!items.length) return host.replaceChildren();
  const all = el('button', { type: 'button' }, 'Voir et régler…');
  all.dataset.exportReviewOpen = '';
  all.onclick = () => open?.();
  host.replaceChildren(el('p', {}, el('b', {}, `À vérifier avant de publier (${items.length})`)),
    el('ul', {}, ...items.slice(0, 3).map(item => el('li', {}, item.text)), ...items.length > 3 ? [el('li', {}, `… et ${items.length - 3} autre${items.length > 4 ? 's' : ''}.`)] : []),
    ...open ? [all] : []);
}
