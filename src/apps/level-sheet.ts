import { nextVersion, versionText } from '../content/level-identity';
import type { Room } from '../content/room';
import { AUTHOR_NAME_MAX, keepAuthorName, readAuthorName } from './author-name';
import { el, field, hint } from './dom';
import './export-reach.css';

/**
 * « Fiche du niveau » of the « Exporter » window (docs/235): what « Exporter le niveau » will write
 * about the file. The name is the one typed here before, always in sight and never made up.
 */
export function renderLevelSheet(host: HTMLElement, room: Room) {
  // Words typed and not exported yet stay when the window is opened again on the same level.
  const typed = host.dataset.level === room.id ? host.querySelector<HTMLInputElement>('[data-sheet-changes]')?.value ?? '' : '';
  const last = room.identity?.versions[0];
  const { version, fresh } = nextVersion(room);
  const by = el('input', { type: 'text', maxLength: AUTHOR_NAME_MAX, value: readAuthorName(), autocomplete: 'off', placeholder: 'facultatif' });
  by.dataset.sheetBy = '';
  by.onchange = () => keepAuthorName(by.value);
  const changes = el('input', { type: 'text', maxLength: 200, value: typed, autocomplete: 'off', placeholder: 'facultatif, par exemple : porte du labo déplacée' });
  changes.dataset.sheetChanges = '';
  const state = el('p', {}, el('strong', {}, `Fiche du niveau : version ${version}`),
    fresh ? last ? ` · avant : ${versionText(last)}` : ' · la première' : ` · rien n’a changé depuis, le numéro reste (${versionText(last!)})`);
  state.dataset.sheetVersion = String(version);
  host.dataset.level = room.id;
  host.replaceChildren(state, el('div', { className: 'level-sheet' }, field('Votre nom', by), field('Ce qui a changé', changes)),
    hint('« Exporter le niveau » les écrit dans le fichier avec la date. Le jeu ne les contient jamais.'));
}

/** What the author typed in the sheet. */
export const sheetWords = (host: HTMLElement) => ({
  by: host.querySelector<HTMLInputElement>('[data-sheet-by]')?.value ?? '',
  changes: host.querySelector<HTMLInputElement>('[data-sheet-changes]')?.value ?? '',
});
