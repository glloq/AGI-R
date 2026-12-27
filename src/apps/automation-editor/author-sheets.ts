import type { Room } from '../../content/room';
import type { LevelLogic, LogicLine } from '../../content/level-logic';
import { button, el } from './reaction-dom';

type Sheet = NonNullable<Room['logicSheets']>[number];
type Ref = Sheet['refs'][number];
const key = (ref: Ref) => ref.at === 'rule' ? 'rule:' + ref.to + '/' + ref.input : 'reaction:' + ref.id;
const lineKey = (line: LogicLine) => line.system + ':' + line.key;

/**
 * One room commit on save. No change until the native dialog is accepted. ORCH-G7 (docs/131): the
 * sheets are opened from the summary as tabs; `opened` is told the sheet just saved (or '' when it
 * was deleted).
 */
export function mountSheets(root: HTMLElement, commit: (room: Room) => boolean, opened: (id: string) => void) {
  const bar = el('div', { class: 'sheet-bar' });
  root.prepend(bar);
  let room: Room;
  let pending: string | undefined;
  let index: LevelLogic;

  function edit(sheet: Sheet | undefined) {
    const source = room;
    const title = el('input', { 'aria-label': 'Nom de la feuille', maxlength: '64', required: '', value: sheet?.label ?? '' });
    const error = el('p', { role: 'alert' });
    const list = el('div', { class: 'sheet-choices' });
    const checks = new Map<string, { ref: Ref; input: HTMLInputElement }>();
    const checked = new Set(sheet?.refs.map(key));
    // The key only tells apart two lines of the same name (docs/190).
    const lines = index.sections.flatMap(section => section.lines);
    const named = (line: LogicLine) => line.label + (lines.some(other => other !== line && other.label === line.label) ? ' · ' + line.key : '');
    function add(ref: Ref, label: string) {
      const input = el('input', { type: 'checkbox' });
      input.checked = checked.has(key(ref));
      checks.set(key(ref), { ref, input });
      list.append(el('label', {}, input, label));
    }
    for (const section of index.sections) for (const line of section.lines) {
      if (line.system === 'reaction' && line.open.at === 'reaction') add(line.open, 'Quand · ' + named(line));
      if (line.system === 'rule' && line.open.at === 'rule') add(line.open, 'Tant que · ' + named(line));
    }
    for (const ref of sheet?.refs ?? []) if (!checks.has(key(ref))) add(ref, 'Référence absente · ' + key(ref));
    const dialog = el('dialog', { 'aria-label': 'Feuille auteur' });
    function apply(sheets: Sheet[], id: string) {
      if (room !== source) { error.textContent = 'Le niveau a changé. Fermez puis rouvrez la feuille.'; return; }
      const next = { ...source };
      if (sheets.length) next.logicSheets = sheets;
      else delete next.logicSheets;
      // Sandbox notifications run in a microtask. Select the ID when its option exists.
      pending = id;
      if (!commit(next)) { pending = undefined; error.textContent = 'Modification refusée par le Lab.'; return; }
      dialog.close();
    }
    const save = button('Enregistrer', {}, () => {
      const label = title.value.trim();
      if (!label) { error.textContent = 'Donnez un nom à la feuille.'; title.focus(); return; }
      const refs = [...checks.values()].filter(item => item.input.checked).map(item => item.ref);
      if (refs.length > 256) { error.textContent = 'Limite de 256 références par feuille.'; return; }
      const id = sheet?.id ?? 'f-' + crypto.getRandomValues(new Uint32Array(3)).join('-');
      const next = { id, label, refs };
      const all = source.logicSheets ?? [];
      apply(sheet ? all.map(item => item === sheet ? next : item) : [...all, next], id);
    });
    const actions = el('div', { class: 'sheet-bar' }, save, button('Annuler', {}, () => dialog.close()));
    if (sheet) actions.append(button('Supprimer la feuille', {}, () => {
      actions.replaceChildren(button('Confirmer la suppression de la feuille seule', {}, () =>
        apply(source.logicSheets!.filter(item => item !== sheet), '')), button('Annuler', {}, () => dialog.close()));
    }));
    dialog.append(el('h3', { text: sheet ? 'Modifier la feuille' : 'Nouvelle feuille' }), el('label', {}, 'Nom', title),
      el('p', { text: 'Cochez les réactions et circuits à afficher. Décocher retire uniquement la référence.' }), list, error, actions);
    root.append(dialog);
    dialog.onclose = () => dialog.remove();
    dialog.showModal();
    title.focus();
  }

  return {
    bar,
    /** ORCH-G1 (docs/131): the sheets for the summary, and the one shown ('' : none). */
    sheets: () => (room?.logicSheets ?? []).map(sheet => ({ id: sheet.id, label: sheet.label, count: sheet.refs.length })),
    /** The words under a sheet's tab: its references, or those that no longer exist. */
    note(id: string) {
      const sheet = room?.logicSheets?.find(item => item.id === id);
      if (!sheet) return '';
      const known = new Set(index.sections.flatMap(section => section.lines.map(lineKey)));
      const missing = sheet.refs.filter(ref => !known.has(key(ref)));
      return missing.length ? missing.length + ' référence(s) absente(s) · Modifier pour vérifier' : sheet.refs.length + ' référence(s)';
    },
    /** The dialog of the sheet `id` (rename, choose its chains, delete). */
    edit: (id: string) => edit(room?.logicSheets?.find(item => item.id === id)),
    /** ORCH-G3: whether the sheet `id` lists `line`. */
    has: (id: string, line: LogicLine) => !!room?.logicSheets?.find(sheet => sheet.id === id)?.refs.some(ref => key(ref) === lineKey(line)),
    create: () => (room?.logicSheets?.length ?? 0) < 32 && edit(undefined),
    /** ORCH-G5: reactions made from the palette of the sheet `id` join it (once, no dialog). */
    adopt(id: string, reactions: readonly string[]) {
      const sheet = room?.logicSheets?.find(item => item.id === id);
      if (!sheet) return;
      const have = new Set(sheet.refs.map(key));
      const refs = [...sheet.refs, ...reactions.map(item => ({ at: 'reaction' as const, id: item })).filter(ref => !have.has(key(ref)))].slice(0, 256);
      if (refs.length === sheet.refs.length) return;
      commit({ ...room, logicSheets: room.logicSheets!.map(item => item === sheet ? { ...sheet, refs } : item) });
    },
    fill(next: Room, logic: LevelLogic) {
      const id = pending;
      pending = undefined;
      room = next;
      index = logic;
      if (id) opened(id);
      else if (id === '') opened('');
    },
  };
}
