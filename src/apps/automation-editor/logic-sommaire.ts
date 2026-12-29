import { button, el } from './reaction-dom';
import type { LogicSummary, LogicTarget } from './mixed-view';

/**
 * « Sommaire » of « Orchestrer » (ORCH-G1, docs/131): the parts of the level whose logic the graph
 * can show, each with its count: the whole level, the pieces in the order of the plan, the puzzles
 * (a reaction's `group`), the author's sheets, and the object chosen in « Construire », which no
 * longer greys the graph on arrival: « Voir » lights its chain.
 */
export function mountLogicSummary(root: HTMLElement, host: { show(target: LogicTarget): void; newSheet(): void }) {
  root.classList.add('logic-sommaire');
  const row = (label: string, count: string, attrs: Record<string, string>, target: LogicTarget, current: boolean, title?: string) => {
    const item = button('', { ...attrs, class: 'logic-sommaire-row', ...(title ? { title } : {}) }, () => host.show(target));
    item.append(el('span', { text: label }), el('small', { text: count }));
    if (current) item.setAttribute('aria-current', 'true');
    return item;
  };
  let wiredOpen: boolean | undefined;
  const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`;
  return {
    fill(summary: LogicSummary | undefined) {
      if (!summary) { root.replaceChildren(); return; }
      const { shown } = summary;
      const whole = !shown.overview && !shown.journey && !shown.piece && !shown.topic && !shown.sheet && !shown.line;
      const parts: HTMLElement[] = [
        el('h3', { text: 'Sommaire' }),
        row('Vue d’ensemble', String(summary.pieces.length), { 'data-summary': 'overview' }, { kind: 'overview' }, !!shown.overview, 'Le plan des pièces : ce qui s’y déclenche et ce qui passe de l’une à l’autre'),
        row('Parcours du joueur', '⇢', { 'data-summary': 'journey' }, { kind: 'journey' }, !!shown.journey, 'Les pièces dans l’ordre du joueur, et ce qui ouvre chaque passage'),
        row('Tout le niveau', String(summary.total), { 'data-summary': 'level' }, { kind: 'level' }, whole, 'Toute la logique du niveau dans le graphe'),
      ];
      if (summary.lines.length) {
        parts.push(el('h4', { text: 'Production' }));
        for (const line of summary.lines) parts.push(row(line.label, plural(line.count, 'étape'), { 'data-summary-line': line.id }, { kind: 'line', id: line.id }, shown.line === line.id, 'Le chemin des pièces, machine après machine, et ce qui les met en marche'));
      }
      if (summary.pieces.length) {
        parts.push(el('h4', { text: 'Pièces' }));
        for (const piece of summary.pieces) parts.push(row(piece.label, piece.count + (piece.builtin ? ` · ⚙ ${piece.builtin}` : ''),
          { 'data-summary-piece': piece.id }, { kind: 'piece', id: piece.id }, shown.piece === piece.id,
          `${plural(piece.count, 'réaction ou lien')}${piece.builtin ? `, ${piece.builtin} intégré(s) aux objets` : ''} : seulement cette pièce dans le graphe`));
      }
      if (summary.topics.length) {
        const topicRow = (topic: LogicSummary['topics'][number]) => row(topic.name, String(topic.count), { 'data-summary-topic': topic.name },
          { kind: 'topic', name: topic.name }, shown.topic === topic.name, 'Les réactions de cette énigme, et les messages, mémoires et dialogues qu’elles partagent');
        const puzzles = summary.topics.filter(topic => !topic.wired);
        const circuits = summary.topics.filter(topic => topic.wired);
        if (puzzles.length) parts.push(el('h4', { text: 'Énigmes' }), ...puzzles.map(topicRow));
        // LOGIQUE-1 (docs/163): plain wires (each automatic door makes one) stay folded under their count.
        if (circuits.length) {
          const box = el('details', { class: 'logic-sommaire-wired', 'data-summary-wired': String(circuits.length) }, el('summary', { text: `Objets reliés par un fil (${circuits.length})` }), ...circuits.map(topicRow));
          box.open = wiredOpen ?? circuits.length <= 6;
          box.ontoggle = () => { if (box.isConnected) wiredOpen = box.open; };
          parts.push(box);
        }
      }
      parts.push(el('h4', { text: 'Feuilles' }));
      for (const sheet of summary.sheets) parts.push(row(sheet.label, String(sheet.count), { 'data-summary-sheet': sheet.id },
        { kind: 'sheet', id: sheet.id }, shown.sheet === sheet.id, 'Votre feuille : les réactions et liens que vous y avez rangés'));
      parts.push(button('+ Nouvelle feuille', { class: 'logic-sommaire-new', 'data-summary-new-sheet': '', title: 'Ranger des réactions et des liens dans une feuille à vous' }, () => host.newSheet()));
      if (summary.object) {
        const object = summary.object;
        const card = el('div', { class: 'logic-sommaire-object', 'data-summary-chosen': object.id });
        card.append(el('strong', { text: object.label }), el('small', { text: [object.piece, plural(object.count, 'logique')].filter(Boolean).join(' · ') }));
        if (!object.shown) card.append(button('Voir', { 'data-summary-object': '', title: 'Éclairer sa chaîne dans le graphe' }, () => host.show({ kind: 'object' })));
        parts.push(el('h4', { text: 'Objet choisi' }), card);
      }
      root.replaceChildren(...parts);
    },
  };
}
