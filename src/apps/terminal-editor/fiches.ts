import { artworkIds, artworkNames } from '../../content/surface-materials';
import type { Room } from '../../content/room';
import { replaceElement } from '../../content/terminal-edit';
import { blockSentence, conditionSentence } from '../../content/terminal-sentences';
import { applyStarter, blockFromTopic, blockReaders, conversationForTopic, topicStarters } from '../../content/terminal-threads';
import { faceChoices as faceWords, hintLevelChoices, inboundTriggerKinds, matchChoices, parseNumber, refChoices, strategyChoices } from '../../content/terminal-parts';
import {
  helpModes, terminalModes, terminalModeWords, terminalThemes, terminalThemeWords, terminalViews, terminalViewWords, TERMINAL_LIMITS, variableScopes,
  type TerminalBlock, type TerminalCommand, type TerminalHint, type TerminalInbound, type TerminalProgram, type TerminalTopic, type TerminalVariable,
} from '../../content/terminals';
import { area, button, check, choice, field, h, input, lines, without, type Pair } from './dom';
import { facePreview } from './face-preview';
import { faceGestures } from '../../content/face-gestures';
import { gestureIds, type ExpressionId, type GestureId } from '../../content/gesture-ids';
import { conditionForm, effectsForm, fold, partEditor, responseForm, responsesForm, type FormContext } from './forms';

/**
 * The fiches of the « Terminaux » page for the program and its elements (docs/47 § 12): every
 * field as a form — commands with their responses, conditions and arguments; hints with their
 * conditions; reactions with their trigger and response; variables with their starting value;
 * the greeting, the unknown command and the approach. The JSON stays below, folded, for the rare
 * case and for copying.
 */
export interface FichePage extends FormContext {
  update(change: (program: TerminalProgram) => TerminalProgram, done?: string): boolean;
  json(value: unknown, apply: (parsed: unknown) => void, label?: string): HTMLElement;
}

const faceChoices: Pair[] = [['', '—'], ...faceWords];
const helpWords = { auto: 'générée', custom: 'écrite', mixed: 'texte puis liste', partial: 'incomplète (secteur illisible)', off: 'aucune' } as const;
const section = (title: string) => h('h4', { textContent: title });

export function generalFiche(page: FichePage, target: TerminalProgram): HTMLElement {
  const set = (key: string, value: unknown, done = 'Programme modifié.') => page.update(item => without(item, key, value), done);
  const dialogues: Pair[] = [['', '— aucun —'], ...target.dialogues.map(item => [item.id, item.label] as const)];
  const { commands: _c, dialogues: _d, hints: _h, inbound: _i, variables: _v, topics: _t, blocks: _b, ...rest } = target;
  void _c; void _d; void _h; void _i; void _v; void _t; void _b;
  const matching = (key: 'case' | 'accents' | 'spaces', value: boolean) => page.update(item => ({ ...item, matching: { ...item.matching, [key]: value } }), 'Comparaison modifiée.');
  // « Accueil & aide » (docs/48 § 6.4): who it is, how it greets, how it helps; the rest folded.
  const fiche = h('div', { className: 'term-fiche', dataset: { termFiche: 'general' } },
    field('Nom', input(target.label, value => set('label', value), 'text', undefined, 'general.label')),
    field('Mode', choice(terminalModes.map(mode => [mode, terminalModeWords[mode]] as const), target.mode, value => set('mode', value), undefined, 'general.mode')),
    field('Invite', input(target.prompt, value => set('prompt', value), 'text', undefined, 'general.prompt')),
    field('Dialogue de départ', choice(dialogues, target.start, value => set('start', value || undefined), undefined, 'general.start')),
    fold(page, 'general.greeting', `Accueil à chaque connexion (${target.greeting.length})`, [h('p', { className: 'term-note', textContent: 'La première réponse qui convient est dite (première visite, visites suivantes…).' }),
      responsesForm(page, target.greeting, value => page.update(item => ({ ...item, greeting: value }), 'Accueil modifié.'), 'general.greeting')], true),
    field('Aide', choice(helpModes.map(mode => [mode, helpWords[mode]] as const), target.help.mode, value => page.update(item => ({ ...item, help: { ...item.help, mode: value as TerminalProgram['help']['mode'] } })), undefined, 'general.help')),
    field('Texte de l’aide', area(target.help.text ?? '', value => page.update(item => ({ ...item, help: without(item.help, 'text', value || undefined) })), 3, undefined, 'general.helpText')),
    field('Mots qui ouvrent l’aide (virgules)', input(target.help.names.join(', '), value => page.update(item => ({ ...item, help: { ...item.help, names: value.split(',').map(word => word.trim()).filter(Boolean) } }), 'Aide modifiée.'), 'text', 'Mots de l’aide', 'general.helpNames')),
    fold(page, 'general.unknown', `Commande inconnue (${target.unknown.length})`, [h('p', { className: 'term-note', textContent: 'Vide : une phrase générique répond.' }),
      responsesForm(page, target.unknown, value => page.update(item => ({ ...item, unknown: value }), 'Réponse modifiée.'), 'general.unknown', 6)]),
    fold(page, 'general.advanced', 'Avancé : identifiant, alimentation, verrouillage, saisie, détail', [h('div', { className: 'term-fiche' },
      field('Identifiant', input(target.id, value => set('id', value, 'Identifiant changé : les scénarios et les réactions qui le nomment suivent.'), 'text', undefined, 'general.id')),
      field('Allumé au départ', check(target.power, value => set('power', value), undefined, 'general.power')),
      field('Hors tension', input(target.offText, value => set('offText', value || undefined), 'text', undefined, 'general.offText')),
      field('Verrouillé', input(target.lockedText, value => set('lockedText', value || undefined), 'text', undefined, 'general.lockedText')),
      field('Réactions gardées au plus', input(target.queue, value => set('queue', Math.max(1, Math.min(TERMINAL_LIMITS.queue, Math.round(Number(value) || 1)))), 'number', 'File d’attente', 'general.queue')),
      section('Comparer ce que tape le joueur'),
      field('Compter les majuscules', check(target.matching.case, value => matching('case', value), 'Compter les majuscules', 'general.case')),
      field('Compter les accents', check(target.matching.accents, value => matching('accents', value), 'Compter les accents', 'general.accents')),
      field('Compter les espaces', check(target.matching.spaces, value => matching('spaces', value), 'Compter les espaces', 'general.spaces')),
      page.json(rest, parsed => page.update(item => ({ ...item, ...(parsed as object), commands: item.commands, dialogues: item.dialogues, hints: item.hints, inbound: item.inbound, variables: item.variables, topics: item.topics, blocks: item.blocks } as TerminalProgram), 'Programme modifié.'), 'Programme sans ses listes (accueil, commande inconnue, approche, comparaison…)'))]));
  return fiche;
}

/** « Apparence »: the screen's colours, the idle face, the typing, the robot's approach and camera. */
export function appearanceFiche(page: FichePage, target: TerminalProgram): HTMLElement {
  const set = (key: string, value: unknown, done = 'Programme modifié.') => page.update(item => without(item, key, value), done);
  const approach = target.approach;
  const setApproach = (key: string, value: unknown) => page.update(item => ({ ...item, approach: without(item.approach ?? { distance: 0.6, range: 3, camera: { view: 'shoulder' as const, distance: 0.35, height: 0.1, fov: 55, text: 0.6 } }, key, value) }), 'Approche modifiée.');
  const setCamera = (key: string, value: number | string | undefined) => {
    if (value === undefined || !approach) return;
    setApproach('camera', { ...approach.camera, [key]: value });
  };
  const fiche = h('div', { className: 'term-fiche', dataset: { termFiche: 'appearance' } },
    field('Apparence de l’écran', choice(terminalThemes.map(theme => [theme, terminalThemeWords[theme]] as const), target.theme, value => set('theme', value), undefined, 'general.theme')),
    field('Expression au repos', choice([['', '— celle de la console —'], ...faceWords], target.idleFace, value => set('idleFace', value || undefined), undefined, 'general.idleFace')),
    field('Défilement lettre par lettre', check(target.typing, value => set('typing', value), undefined, 'general.typing')),
    fold(page, 'general.face', 'Visage : réactions et gestes spontanés', faceFields(page, target)),
    fold(page, 'general.approach', 'Approche du robot et cadrage', approachFields()));
  return fiche;

  function approachFields(): HTMLElement[] {
    const on = check(approach !== undefined, value => page.update(item => (value ? { ...item, approach: { distance: 0.6, range: 3, camera: { view: 'shoulder' as const, distance: 0.35, height: 0.1, fov: 55, text: 0.6 } } } : without(item, 'approach', undefined)), 'Approche modifiée.'), 'Régler l’approche', 'general.approach.on');
    const items: HTMLElement[] = [h('div', { className: 'term-fiche' }, field('Régler l’approche (sinon : calculée)', on))];
    if (!approach) return items;
    const grid = items[0]!;
    const stand = approach.stand;
    const setStand = (axis: 0 | 1, value: string) => {
      const parsed = parseNumber(value);
      if (parsed === undefined) return setApproach('stand', undefined);
      const next: [number, number] = stand ? [...stand] : [0, 0];
      next[axis] = parsed;
      setApproach('stand', next);
    };
    grid.append(
      field('Place du robot x (vide : devant)', input(stand?.[0], value => setStand(0, value), 'number', 'Place x', 'general.approach.x')),
      field('Place du robot z', input(stand?.[1], value => setStand(1, value), 'number', 'Place z', 'general.approach.z')),
      field('Distance à l’écran (m)', input(approach.distance, value => setApproach('distance', parseNumber(value)), 'number', 'Distance', 'general.approach.distance')),
      field('Portée d’activation (m)', input(approach.range, value => setApproach('range', parseNumber(value)), 'number', 'Portée', 'general.approach.range')),
      field('Caméra', choice(terminalViews.map(view => [view, terminalViewWords[view]] as const), approach.camera.view, value => setCamera('view', value), 'Caméra', 'general.approach.view')),
      ...(approach.camera.view === 'manual' ? [
        field('Caméra : distance (m)', input(approach.camera.distance, value => setCamera('distance', parseNumber(value)), 'number', 'Caméra distance', 'general.approach.cd')),
        field('Caméra : hauteur (m)', input(approach.camera.height, value => setCamera('height', parseNumber(value)), 'number', 'Caméra hauteur', 'general.approach.ch'))] : []),
      field('Caméra : champ (°)', input(approach.camera.fov, value => setCamera('fov', parseNumber(value)), 'number', 'Caméra champ', 'general.approach.fov')),
      field('Part du texte (0,3–0,7)', input(approach.camera.text, value => setCamera('text', parseNumber(value)), 'number', 'Part du texte', 'general.approach.text')),
      field('Refus si inaccessible', input(approach.refusal, value => setApproach('refusal', value || undefined), 'text', 'Refus', 'general.approach.refusal')),
      section('Accessible seulement si'),
      conditionForm(page, approach.if, value => setApproach('if', value), 'general.approach.if', 'Toujours accessible.'));
    return items;
  }
}

/** Events of a program the face reacts to (TF-2), in the order they come. */
const faceEvents = [
  ['connect', 'Connexion du robot'],
  ['message', 'Message reçu'],
  ['unknown', 'Commande inconnue'],
  ['hint', 'Indice demandé'],
  ['disconnect', 'Départ du robot'],
] as const;

/**
 * « Visage » (TF-2, docs/69): an animated preview, what the face does at each event of the program
 * (an expression or a gesture), and the gestures it plays by itself at rest, drawn at random in the
 * author's list about every N seconds. Each choice plays in the preview.
 */
function faceFields(page: FichePage, target: TerminalProgram): HTMLElement[] {
  const preview = facePreview(target.idleFace);
  const reactions = target.faceReactions ?? {};
  const setReaction = (event: (typeof faceEvents)[number][0], value: string) => {
    preview.play((value || undefined) as ExpressionId | undefined);
    page.update(item => {
      const next = without(item.faceReactions ?? {}, event, value || undefined);
      return without(item, 'faceReactions', Object.keys(next).length ? next : undefined);
    }, 'Réaction du visage modifiée.');
  };
  const trial = choice(faceChoices.filter(([id]) => id !== ''), 'gesture-success', value => preview.play(value as ExpressionId), 'Expression ou geste à essayer', 'general.face.try');
  const spontaneous = target.spontaneous;
  const setSpontaneous = (gestures: readonly GestureId[], every = spontaneous?.every ?? 15) =>
    page.update(item => without(item, 'spontaneous', gestures.length ? { gestures: [...gestures], every } : undefined), 'Gestes spontanés modifiés.');
  const chosen = new Set<GestureId>(spontaneous?.gestures ?? []);
  const boxes = gestureIds.map(gesture => {
    const box = check(chosen.has(gesture), on => {
      if (on) chosen.add(gesture); else chosen.delete(gesture);
      if (on) preview.play(gesture);
      setSpontaneous(gestureIds.filter(id => chosen.has(id)));
    }, faceGestures[gesture].label, `general.face.spontaneous.${gesture}`);
    return h('label', { className: 'term-check' }, box, ` ${faceGestures[gesture].label}`);
  });
  return [
    h('div', { className: 'term-face-try' }, preview.canvas,
      h('div', { className: 'term-fiche' }, field('Essayer', trial), button('Rejouer', () => preview.play(trial.value as ExpressionId), 'Rejouer l’expression ou le geste', { termFaceReplay: '' }))),
    section('Réaction à chaque événement (si la réponse n’en donne pas)'),
    h('div', { className: 'term-fiche' }, ...faceEvents.map(([event, label]) =>
      field(label, choice(faceChoices, reactions[event], value => setReaction(event, value), label, `general.face.${event}`)))),
    section('Gestes spontanés au repos (tirés au hasard dans cette liste)'),
    h('div', { className: 'term-fiche' },
      field('Environ toutes les (s)', input(spontaneous?.every ?? 15, value => {
        const every = parseNumber(value);
        if (every !== undefined && chosen.size) setSpontaneous(gestureIds.filter(id => chosen.has(id)), Math.min(600, Math.max(4, every)));
      }, 'number', 'Intervalle des gestes spontanés', 'general.face.every'))),
    h('div', { className: 'term-checks', dataset: { termSpontaneous: '' } }, ...boxes),
  ];
}

export function commandFiche(page: FichePage, command: TerminalCommand, index: number): HTMLElement[] {
  const replace = (next: TerminalCommand, done = 'Modifié.') => page.update(item => replaceElement(item, 'commands', index, next), done);
  const set = (key: string, value: unknown) => replace(without(command, key, value));
  const args = command.args;
  const setArgs = (key: string, value: unknown) => set('args', without(args ?? { min: 0, max: 1 }, key, value));
  // What the author sets for every command first (docs/48 § 6.4): what is typed, what is answered.
  const items: HTMLElement[] = [
    section('Quand le joueur tape'),
    field('Commande', input(command.name, value => set('name', value), 'text', undefined, `commands.${index}.name`)),
    field('Alias (virgules)', input(command.aliases.join(', '), value => set('aliases', value.split(',').map(word => word.trim()).filter(Boolean)), 'text', undefined, `commands.${index}.aliases`)),
    field('Description', input(command.description, value => set('description', value || undefined), 'text', undefined, `commands.${index}.description`)),
    field('Dans l’aide', choice([['visible', 'visible'], ['hidden', 'secrète']], command.help, value => set('help', value), undefined, `commands.${index}.help`)),
    section(`Le terminal répond (${command.responses.length})`),
    h('p', { className: 'term-note', textContent: 'La réponse de plus haute priorité dont la condition est vraie répond ; à priorité égale, la première de la liste.' }),
    responsesForm(page, command.responses, value => set('responses', value), `commands.${index}.responses`),
  ];
  // The rest, rare: folded.
  const rare: HTMLElement[] = [field('Reconnaître', choice(matchChoices, command.match, value => set('match', value), 'Reconnaître', `commands.${index}.match`))];
  if (command.match === 'pattern') rare.push(field('Expression (ligne entière)', input(command.pattern, value => set('pattern', value || undefined), 'text', 'Expression de la commande', `commands.${index}.pattern`)));
  rare.push(
    field('Active au départ', check(command.enabled, value => set('enabled', value), undefined, `commands.${index}.enabled`)),
    field('Priorité', input(command.priority, value => set('priority', Math.max(0, Math.min(99, Math.round(Number(value) || 0)))), 'number', undefined, `commands.${index}.priority`)),
    field('Utilisations max.', input(command.maxUses, value => set('maxUses', parseNumber(value)), 'number', undefined, `commands.${index}.maxUses`)),
    field('Réponse si verrouillée', input(command.lockedText, value => set('lockedText', value || undefined), 'text', undefined, `commands.${index}.lockedText`)),
    field('Réponse une fois épuisée', input(command.exhaustedText, value => set('exhaustedText', value || undefined), 'text', 'Réponse une fois épuisée', `commands.${index}.exhaustedText`)),
    section('Arguments'),
    field('Accepte des arguments', check(args !== undefined, value => set('args', value ? { min: 0, max: 1 } : undefined), 'Accepte des arguments', `commands.${index}.args`)));
  if (args) {
    rare.push(
      field('Au moins', input(args.min, value => setArgs('min', Math.max(0, Math.min(3, Math.round(Number(value) || 0)))), 'number', 'Arguments au moins', `commands.${index}.args.min`)),
      field('Au plus', input(args.max, value => setArgs('max', Math.max(0, Math.min(3, Math.round(Number(value) || 0)))), 'number', 'Arguments au plus', `commands.${index}.args.max`)),
      field('Seuls mots acceptés (virgules, vide : tous)', input(args.values?.join(', '), value => { const words = value.split(',').map(word => word.trim()).filter(Boolean); setArgs('values', words.length ? words : undefined); }, 'text', 'Mots acceptés', `commands.${index}.args.values`)),
      field('Usage (affiché en cas d’erreur)', input(args.usage, value => setArgs('usage', value || undefined), 'text', 'Usage', `commands.${index}.args.usage`)),
      field('Réponse aux mauvais arguments', input(command.argsText, value => set('argsText', value || undefined), 'text', 'Réponse aux mauvais arguments', `commands.${index}.argsText`)));
  }
  rare.push(
    section('Existe seulement si'),
    conditionForm(page, command.showIf, value => set('showIf', value), `commands.${index}.showIf`, 'Toujours (sinon la commande est inconnue, même de l’aide).'),
    section('Utilisable seulement si'),
    conditionForm(page, command.enabledIf, value => set('enabledIf', value), `commands.${index}.enabledIf`, 'Toujours (sinon l’aide la montre verrouillée).'),
    section('Réponse de secours'),
    field('Quand aucune réponse ne convient', check(command.otherwise !== undefined, value => set('otherwise', value ? { id: 'secours', priority: 0, repeat: 'always', text: ['Rien à signaler.'], as: 'terminal', effects: [] } : undefined), 'Réponse de secours', `commands.${index}.otherwise`)));
  if (command.otherwise) rare.push(fold(page, `commands.${index}.otherwise`, 'Réponse de secours', [responseForm(page, command.otherwise, value => set('otherwise', value), `commands.${index}.otherwise`)], true));
  const advancedCount = [command.match !== 'normalized', !command.enabled, command.priority > 0, command.maxUses, args, command.showIf, command.enabledIf, command.otherwise].filter(Boolean).length;
  items.push(fold(page, `commands.${index}.advanced`, `Avancé : reconnaissance, verrouillage, arguments, conditions, secours${advancedCount ? ` (${advancedCount} réglé${advancedCount > 1 ? 's' : ''})` : ''}`, [h('div', { className: 'term-fiche' }, ...rare)]));
  return items;
}

export function hintFiche(page: FichePage, hint: TerminalHint, index: number): HTMLElement[] {
  const set = (key: string, value: unknown) => page.update(item => replaceElement(item, 'hints', index, without(hint, key, value)), 'Modifié.');
  const objectives = refChoices(page.parts(), 'objective');
  return [
    field('Niveau', choice(hintLevelChoices, String(hint.level), value => set('level', Number(value)), undefined, `hints.${index}.level`)),
    field('Texte', area(hint.text, value => set('text', value), 3, undefined, `hints.${index}.text`)),
    field('Énigme', input(hint.puzzle, value => set('puzzle', value || undefined), 'text', undefined, `hints.${index}.puzzle`)),
    field('Étape d’objectif suivie', choice([['', '—'], ...objectives], hint.objective, value => set('objective', value || undefined), 'Étape d’objectif', `hints.${index}.objective`)),
    field('Après (s)', input(hint.after, value => set('after', parseNumber(value)), 'number', undefined, `hints.${index}.after`)),
    field('Après N erreurs', input(hint.afterAttempts, value => set('afterAttempts', parseNumber(value)), 'number', undefined, `hints.${index}.afterAttempts`)),
    field('Verrouillé', check(hint.locked === true, value => set('locked', value || undefined), undefined, `hints.${index}.locked`)),
    field('Expression', choice(faceChoices, hint.face, value => set('face', value || undefined), 'Expression de l’indice', `hints.${index}.face`)),
    field('Image', choice([['', '—'], ...artworkIds.map(art => [art, artworkNames[art]] as const)], hint.image, value => set('image', value || undefined), 'Image de l’indice', `hints.${index}.image`)),
    section('Proposé seulement si'),
    conditionForm(page, hint.if, value => set('if', value), `hints.${index}.if`, 'Toujours.'),
    section('Obsolète quand'),
    conditionForm(page, hint.obsoleteIf, value => set('obsoleteIf', value), `hints.${index}.obsoleteIf`, 'Jamais (l’indice reste proposé).'),
  ];
}

export function inboundFiche(page: FichePage, inbound: TerminalInbound, index: number): HTMLElement[] {
  const set = (key: string, value: unknown) => page.update(item => replaceElement(item, 'inbound', index, without(inbound, key, value)), 'Modifié.');
  return [
    field('Nom', input(inbound.label, value => set('label', value || undefined), 'text', undefined, `inbound.${index}.label`)),
    section('Quand'),
    partEditor(page, inboundTriggerKinds, inbound.on, value => set('on', value), `inbound.${index}.on`, 'Déclencheur'),
    section('Seulement si'),
    conditionForm(page, inbound.if, value => set('if', value), `inbound.${index}.if`),
    section('Comment'),
    field('Stratégie', choice(strategyChoices, inbound.strategy, value => set('strategy', value), undefined, `inbound.${index}.strategy`)),
    field('Priorité', input(inbound.priority, value => set('priority', Math.max(0, Math.min(9, Math.round(Number(value) || 0)))), 'number', undefined, `inbound.${index}.priority`)),
    field('Expire après (s)', input(inbound.expires, value => set('expires', parseNumber(value)), 'number', undefined, `inbound.${index}.expires`)),
    field('Délai minimal (s)', input(inbound.cooldown, value => set('cooldown', parseNumber(value)), 'number', undefined, `inbound.${index}.cooldown`)),
    field('Une seule fois', check(inbound.once === true, value => set('once', value || undefined), undefined, `inbound.${index}.once`)),
    field('Pas deux fois en attente', check(inbound.dedupe, value => set('dedupe', value), 'Pas deux fois en attente', `inbound.${index}.dedupe`)),
    field('Réévaluer à la livraison', check(inbound.reevaluate, value => set('reevaluate', value), undefined, `inbound.${index}.reevaluate`)),
    section('Réponse'),
    responseForm(page, inbound.response, value => set('response', value), `inbound.${index}.response`),
  ];
}

export function variableFiche(page: FichePage, variable: TerminalVariable, index: number): HTMLElement[] {
  const set = (key: string, value: unknown) => page.update(item => replaceElement(item, 'variables', index, without(variable, key, value)), 'Modifié.');
  const start = variable.kind === 'flag'
    ? choice([['true', 'oui'], ['false', 'non']], String(variable.initial === true), value => set('initial', value === 'true'), 'Valeur de départ', `variables.${index}.initial`)
    : input(variable.initial === undefined ? '' : String(variable.initial), value => set('initial', variable.kind === 'number' ? parseNumber(value) : value), variable.kind === 'number' ? 'number' : 'text', 'Valeur de départ', `variables.${index}.initial`);
  return [
    field('Nom', input(variable.label, value => set('label', value), 'text', undefined, `variables.${index}.label`)),
    field('Type', choice([['flag', 'oui/non'], ['number', 'nombre'], ['text', 'texte']], variable.kind, value => page.update(item => replaceElement(item, 'variables', index, { ...variable, kind: value as TerminalVariable['kind'], initial: value === 'flag' ? false : value === 'number' ? 0 : '' } as { id: string }), 'Type changé.'), undefined, `variables.${index}.kind`)),
    field('Valeur de départ', start),
    field('Portée', choice(variableScopes.map(scope => [scope, { session: 'session', terminal: 'terminal', game: 'toute la partie' }[scope]] as const), variable.scope, value => set('scope', value), undefined, `variables.${index}.scope`)),
  ];
}

// ---- Threads of discussion and logic blocks (docs/49, F3) ------------------------------------------

/** A coloured card of a thread, as a block of Scratch: QUAND, SI, ALORS, RÉGLAGES. */
const card = (tone: 'when' | 'if' | 'then' | 'options', title: string, ...body: Node[]) => {
  const box = h('section', { className: `term-card is-${tone}` }, h('h4', { className: 'term-card-title', textContent: title }), ...body);
  box.dataset.termCard = tone;
  return box;
};
const whenWords: readonly Pair[] = [
  ['connection', 'à la connexion'],
  ['live', 'dès que c’est vrai'],
];
const whenNotes = {
  connection: 'Quand le joueur se connecte, le premier fil vrai (par priorité) est raconté.',
  live: 'Dès que la condition devient vraie : raconté tout de suite, après la conversation en cours, ou à la prochaine connexion.',
} as const;

/**
 * A thread: QUAND (the moment, or a quick trigger), SI (the condition, read as a sentence, kept as a
 * block in one click), ALORS (what is said and done, the conversation opened), and its options.
 */
export function topicFiche(page: FichePage, topic: TerminalTopic, index: number): HTMLElement[] {
  const key = `topics.${index}`;
  const set = (name: string, value: unknown, done = 'Fil modifié.') => page.update(item => replaceElement(item, 'topics', index, without(topic, name, value)), done);
  const setResponse = (name: string, value: unknown) => set('response', without(topic.response, name, value));
  const context = page.parts();
  const room = context.room as Room;
  const attempt = (make: (program: TerminalProgram) => TerminalProgram, done: string) => page.update(item => make(item), done);

  const starter = choice([['', '— déclencheur rapide… —'], ...topicStarters.map(item => [item.key, item.label] as const)], '', value => {
    if (!value) return;
    try { attempt(item => applyStarter({ room: context.room, program: item }, index, value), 'Déclencheur appliqué : la condition est remplacée.'); } catch (error) { page.report((error as Error).message); }
  }, 'Déclencheur rapide', `${key}.starter`);
  starter.dataset.termStarter = key;

  const sentence = h('p', { className: 'term-sentence', textContent: topic.if ? `Si ${conditionSentence(room, context.program, topic.if)}.` : topic.when === 'live' ? 'Aucune condition : raconté à la première occasion.' : 'Aucune condition : à chaque connexion.' });
  sentence.dataset.termTopicSentence = key;
  const keep = button('Garder comme bloc logique', () => {
    try { attempt(item => blockFromTopic(item, index).program, 'Condition gardée comme bloc : choisissez-la ailleurs par « Bloc logique ».'); } catch (error) { page.report((error as Error).message); }
  }, 'La condition devient un bloc nommé, réutilisable par les autres fils, les commandes, les indices', { termKeepBlock: key });

  const dialogues: Pair[] = [['', '— aucune —'], ...context.program.dialogues.map(item => [item.id, item.label] as const)];
  const conversation = choice(dialogues, topic.response.goto?.dialogue, value => setResponse('goto', value ? { dialogue: value } : undefined), 'Ouvrir la conversation', `${key}.goto`);
  const create = button('Créer une conversation', () => {
    try { attempt(item => conversationForTopic(item, index).program, 'Conversation créée (section « Conversations ») : ses mots y sont passés.'); } catch (error) { page.report((error as Error).message); }
  }, 'Une conversation à choix, ouverte par ce fil', { termTopicConversation: key });

  return [
    card('when', 'QUAND',
      field('Raconter quand', choice(whenWords, topic.when, value => set('when', value), 'Quand raconter', `${key}.when`)),
      field('Partir de', starter),
      h('p', { className: 'term-note', textContent: whenNotes[topic.when] })),
    card('if', 'SI',
      sentence,
      conditionForm(page, topic.if, value => set('if', value), `${key}.if`, topic.when === 'live' ? 'Aucune condition (raconté tout de suite).' : 'Aucune condition (à chaque connexion).'),
      ...(topic.if && !('block' in topic.if && topic.if.is) ? [h('div', { className: 'term-row-tools' }, keep)] : [])),
    card('then', 'ALORS',
      field('Dire (une variante par ligne)', area(topic.response.text.join('\n'), value => setResponse('text', lines(value)), 3, 'Ce que dit le fil', `${key}.text`)),
      field('Expression', choice([['', '—'], ...faceWords], topic.response.face, value => setResponse('face', value || undefined), 'Expression', `${key}.face`)),
      h('h5', { textContent: 'Et faire' }),
      effectsForm(page, topic.response.effects, value => setResponse('effects', value), `${key}.response.effects`),
      field('Puis ouvrir la conversation', conversation),
      h('div', { className: 'term-row-tools' }, create),
      fold(page, `${key}.response`, 'Tous les réglages de la réponse (condition, variantes, demande à confirmer, recette…)', [responseForm(page, topic.response, value => set('response', value), `${key}.response`)])),
    card('options', 'RÉGLAGES',
      field('Nom', input(topic.label, value => set('label', value || topic.label), 'text', 'Nom du fil', `${key}.label`)),
      field('Groupe', input(topic.group, value => set('group', value.trim() || undefined), 'text', 'Groupe du fil', `${key}.group`)),
      field('Une seule fois dans la partie', check(topic.once, value => set('once', value), 'Une seule fois', `${key}.once`)),
      field('Priorité (0–99, plus haut d’abord)', input(topic.priority, value => set('priority', Math.max(0, Math.min(99, Math.round(Number(value) || 0)))), 'number', 'Priorité du fil', `${key}.priority`))),
  ];
}

/** A logic block: its name, its condition as a sentence and as parts, and who reads it. */
export function blockFiche(page: FichePage, block: TerminalBlock, index: number): HTMLElement[] {
  const key = `blocks.${index}`;
  const set = (name: string, value: unknown) => page.update(item => replaceElement(item, 'blocks', index, without(block, name, value)), 'Bloc modifié.');
  const context = page.parts();
  const readers = blockReaders(context.program, block.id);
  const sentence = h('p', { className: 'term-sentence', textContent: blockSentence(context.room as Room, context.program, block) });
  sentence.dataset.termBlockSentence = key;
  return [
    card('options', 'BLOC',
      field('Nom', input(block.label, value => set('label', value || block.label), 'text', 'Nom du bloc', `${key}.label`)),
      field('Note', input(block.note, value => set('note', value.trim() || undefined), 'text', 'Note du bloc', `${key}.note`))),
    card('if', 'VRAI QUAND',
      sentence,
      conditionForm(page, block.if, value => (value ? set('if', value) : page.report('Un bloc garde au moins une condition.')), `${key}.if`)),
    h('p', { className: 'term-note', textContent: readers.length ? `Lu par : ${readers.join(' ; ')}.` : 'Lu par personne encore : choisissez-le par « Bloc logique » dans une condition.' }),
  ];
}
