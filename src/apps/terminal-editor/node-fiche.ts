import { faceIds } from '../../content/console-faces';
import { nodeOutputs, setNodeOutput } from '../../content/terminal-nodes';
import { blankPart, nodeFieldKinds, repeatChoices, speakerWords, termKinds } from '../../content/terminal-parts';
import { speakers, TERMINAL_LIMITS, type Dialogue, type DialogueNode, type TerminalCondition } from '../../content/terminals';
import { area, button, check, choice, field, h, input, lines, without, type Pair } from './dom';
import { conditionForm, conditionSummary, effectsForm, fold, matcherForm, partFields, type FormContext } from './forms';

/**
 * The fiche of a dialogue node (docs/47 § 12): the fields of its type, each output with its
 * target and its own « Relier », and the author's note. Seventeen types, no JSON needed.
 */
export interface NodePage extends FormContext {
  setNode(change: (node: DialogueNode) => DialogueNode, done?: string): boolean;
  /** The node renamed, the arrows of its dialogue following it. */
  renameNode(from: string, to: string): boolean;
  link(from: string, output: string, label: string): void;
  json(value: unknown, apply: (parsed: unknown) => void, label?: string): HTMLElement;
}

const faceChoices: Pair[] = [['', '—'], ...faceIds.map(face => [face, face] as const)];
const section = (title: string) => h('h4', { textContent: title });

export function nodeFiche(page: NodePage, dialogue: Dialogue, node: DialogueNode): HTMLElement {
  const key = `node.${dialogue.id}.${node.id}`;
  const set = (name: string, value: unknown, done?: string) => page.setNode(item => without(item, name, value), done);
  const fiche = h('div', { className: 'term-fiche', dataset: { termFiche: `node:${node.id}` } },
    h('h4', { textContent: `Nœud « ${node.id} » — ${node.type}` }),
    field('Identifiant', input(node.id, value => page.renameNode(node.id, value.trim()), 'text', undefined, `${key}.id`)),
    field('Note de l’auteur', input(node.note, value => set('note', value.trim() || undefined), 'text', 'Note de l’auteur', `${key}.note`)));
  const firstTerm = (): TerminalCondition => {
    for (const kind of termKinds) {
      try { return blankPart(page.parts(), kind) as TerminalCondition; } catch { /* next */ }
    }
    throw new Error('Aucune condition possible.');
  };
  const attempt = (make: () => void) => { try { make(); } catch (error) { page.report((error as Error).message); } };

  switch (node.type) {
    case 'message':
      fiche.append(
        field('Texte (une variante par ligne)', area(node.text.join('\n'), value => page.setNode(item => ({ ...item, text: lines(value) } as DialogueNode)), 4, undefined, `${key}.text`)),
        field('Variantes', choice(repeatChoices, node.repeat, value => set('repeat', value), 'Variantes', `${key}.repeat`)),
        field('Interlocuteur', choice(speakers.map(speaker => [speaker, speakerWords[speaker]] as const), node.as, value => set('as', value), undefined, `${key}.as`)),
        field('Expression', choice(faceChoices, node.face, value => set('face', value || undefined), undefined, `${key}.face`)));
      break;
    case 'choice': {
      fiche.append(field('Question', input(node.text, value => set('text', value || undefined), 'text', undefined, `${key}.question`)), section(`Choix (${node.choices.length})`));
      const choices = h('div', { className: 'term-responses' });
      node.choices.forEach((option, index) => {
        const setChoice = (name: string, value: unknown) => page.setNode(item => item.type === 'choice' ? { ...item, choices: item.choices.map((entry, at) => (at === index ? without(entry, name, value) : entry)) } : item);
        const move = (delta: -1 | 1) => page.setNode(item => {
          if (item.type !== 'choice') return item;
          const target = index + delta;
          if (target < 0 || target >= item.choices.length) return item;
          const list = [...item.choices];
          [list[index], list[target]] = [list[target]!, list[index]!];
          return { ...item, choices: list };
        });
        const body = h('div', { className: 'term-fiche' },
          field('Texte du choix', input(option.label, value => setChoice('label', value), 'text', 'Texte du choix', `${key}.choices.${index}.label`)),
          field('Identifiant', input(option.id, value => setChoice('id', value), 'text', 'Identifiant du choix', `${key}.choices.${index}.id`)),
          field('Proposé une seule fois', check(option.once === true, value => setChoice('once', value || undefined), 'Une seule fois', `${key}.choices.${index}.once`)),
          section('Proposé seulement si'),
          conditionForm(page, option.if, value => setChoice('if', value), `${key}.choices.${index}.if`),
          section('Effets'),
          effectsForm(page, option.effects, value => setChoice('effects', value), `${key}.choices.${index}.effects`));
        const tools = h('span', { className: 'term-row-tools' },
          button('↑', () => move(-1), 'Monter'), button('↓', () => move(1), 'Descendre'),
          button('✕', () => {
            if (node.choices.length <= 1) return page.report('Un nœud « choix » garde au moins un choix.');
            page.setNode(item => item.type === 'choice' ? { ...item, choices: item.choices.filter((_, at) => at !== index) } : item, 'Choix retiré.');
          }, 'Retirer ce choix', { termRemoveChoice: String(index) }));
        choices.append(h('div', { className: 'term-response-row' }, tools, fold(page, `${key}.choices.${index}`, `${option.label}${option.if ? ` — si ${conditionSummary(option.if)}` : ''}`, [body], node.choices.length <= 2)));
      });
      if (node.choices.length < TERMINAL_LIMITS.choices) {
        choices.append(button('+ choix', () => page.setNode(item => {
          if (item.type !== 'choice') return item;
          const taken = new Set(item.choices.map(entry => entry.id));
          let id = 'a';
          for (let code = 97; taken.has(id); code++) id = code <= 122 ? String.fromCharCode(code) : `choix-${code - 122}`;
          return { ...item, choices: [...item.choices, { id, label: `Choix ${id.toUpperCase()}`, effects: [] }] };
        }, 'Choix ajouté.'), undefined, { termAddChoice: '' }));
      }
      fiche.append(choices);
      break;
    }
    case 'input':
      fiche.append(
        field('Question', input(node.text, value => set('text', value || undefined), 'text', undefined, `${key}.question`)),
        section('Réponse attendue'),
        ...matcherForm(page, node.accept, value => set('accept', value), `${key}.accept`),
        field('Texte si refusée', input(node.failText, value => set('failText', value || undefined), 'text', 'Texte si refusée', `${key}.failText`)),
        section('Effets si acceptée'),
        effectsForm(page, node.effects, value => set('effects', value), `${key}.effects`));
      break;
    case 'condition':
      fiche.append(section('Vrai si'), conditionForm(page, node.if, value => {
        if (!value) return page.report('Un nœud « condition » garde une condition : retirez le nœud, ou changez la condition.');
        set('if', value);
      }, `${key}.if`));
      break;
    case 'branch': {
      fiche.append(section(`Branches (${node.branches.length}) — la première vraie l’emporte`));
      node.branches.forEach((branch, index) => {
        const tools = h('span', { className: 'term-row-tools' }, button('✕', () => {
          if (node.branches.length <= 1) return page.report('Un nœud « branchement » garde au moins une branche.');
          page.setNode(item => item.type === 'branch' ? { ...item, branches: item.branches.filter((_, at) => at !== index) } : item, 'Branche retirée.');
        }, 'Retirer cette branche', { termRemoveBranch: String(index) }));
        fiche.append(h('div', { className: 'term-response-row' }, tools, h('div', {}, h('b', { textContent: `Branche ${index + 1} : vraie si` }),
          conditionForm(page, branch.if, value => {
            if (!value) return page.report('Une branche garde une condition.');
            page.setNode(item => item.type === 'branch' ? { ...item, branches: item.branches.map((entry, at) => (at === index ? { ...entry, if: value } : entry)) } : item);
          }, `${key}.branches.${index}.if`))));
      });
      if (node.branches.length < 8) {
        fiche.append(button('+ branche', () => attempt(() => page.setNode(item => {
          if (item.type !== 'branch') return item;
          const other = dialogue.nodes.find(entry => entry.id !== item.id)?.id ?? item.id;
          return { ...item, branches: [...item.branches, { if: firstTerm(), next: other }] };
        }, 'Branche ajoutée.')), undefined, { termAddBranch: '' }));
      }
      break;
    }
    case 'action':
      fiche.append(section('Effets (dans l’ordre)'), effectsForm(page, node.effects, value => set('effects', value), `${key}.effects`, 1));
      break;
    case 'hint':
      fiche.append(h('p', { className: 'term-note', textContent: 'Montre l’indice suivant disponible (le niveau le plus bas pas encore montré).' }));
      break;
    case 'return': case 'end':
      fiche.append(h('p', { className: 'term-note', textContent: node.type === 'return' ? 'Revient au dialogue qui a appelé celui-ci (nœud « appel »).' : 'Termine le dialogue.' }));
      break;
    default: {
      const fields = nodeFieldKinds[node.type];
      if (fields) fiche.append(...partFields(page, fields, node as unknown as Record<string, unknown>, value => page.setNode(() => value as unknown as DialogueNode), key));
    }
  }

  // The outputs: each with its target, and « Relier » to pick it in the graph.
  const index = dialogue.nodes.findIndex(item => item.id === node.id);
  const outputs = nodeOutputs(dialogue, index);
  if (outputs.length) {
    fiche.append(section('Sorties'));
    const others: Pair[] = dialogue.nodes.filter(item => item.id !== node.id || item.type === 'input').map(item => [item.id, `${item.id} (${item.type})`] as const);
    for (const output of outputs) {
      const items: Pair[] = output.required ? others : [['', output.fallbackLabel], ...others];
      const select = choice(items, output.target ?? '', value => attempt(() => page.setNode(item => setNodeOutput(item, output.key, value || undefined), `${output.label} → ${value || output.fallbackLabel}.`)), output.label, `${key}.out.${output.key}`);
      select.dataset.termOutput = output.key;
      const row = h('span', { className: 'term-output' }, select, button('Relier', () => page.link(node.id, output.key, output.label), `Puis cliquez dans le graphe le nœud où mène « ${output.label} »`, { termLinkOutput: output.key }));
      fiche.append(field(output.label, row));
    }
  }
  fiche.append(page.json(node, parsed => page.setNode(() => parsed as DialogueNode, 'Nœud remplacé.')));
  return fiche;
}
