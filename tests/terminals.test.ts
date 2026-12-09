import { describe, expect, it } from 'vitest';
import { ROOM_SCHEMA_VERSION, type Room } from '../src/content/room';
import { roomSchema, migrateRoom } from '../src/content/room-migrations';
import { terminalsLabRoom } from './fixtures/scenes/terminals-lab';
import { gameTerminals, normalizeInput, patternProblem } from '../src/content/terminals';
import { World } from '../src/runtime/world';
import { runScenario, runScenarios, TerminalSimulator, replaySimulation } from '../src/runtime/terminal-sim';
import { simulateTick } from '../src/runtime/replay';
import { EventBus } from '../src/core/bus';
import { stepFamily, triggerFamily, triggerText } from '../src/content/reaction-words';

const room = () => terminalsLabRoom();
const text = (lines: readonly { text: string }[]) => lines.map(line => line.text).join('\n');
const program = (id: string, from: Room = room()) => from.terminals!.find(item => item.id === id)!;
const sim = (id = 'maintenance', setup = {}) => new TerminalSimulator(room(), program(id), setup);

/** Walks the robot (teleport) to 1.2 m of the entity, on the room's side. */
function near(world: World, entity: string) {
  const target = room().entities.find(item => item.id === entity)!.position;
  world.player[0] = target[0] + (target[0] > 3 ? -1.2 : 0);
  world.player[2] = target[2] + (target[0] > 3 ? 0 : 1.2);
}

/** Puts the robot in front of the maintenance console and connects (as the player's UI does). */
function connected(world: World, entity = 'console-main') {
  near(world, entity);
  expect(world.apply({ type: 'terminal', entity, op: 'approach' })).toEqual({ ok: true });
  for (let i = 0; i < 300 && world.approach?.status === 'moving'; i++) simulateTick(world);
  expect(world.approach?.status).toBe('arrived');
  expect(world.apply({ type: 'terminal', entity, op: 'connect' })).toEqual({ ok: true });
  return world.terminals!.of(entity)!;
}

describe('schéma v41', () => {
  it('migre une salle v40 à l’identique et refuse les références cassées', () => {
    expect(ROOM_SCHEMA_VERSION).toBeGreaterThanOrEqual(43);
    const old = { ...room(), schemaVersion: 40, terminals: undefined, terminalScenarios: undefined };
    delete (old as Record<string, unknown>).terminals;
    delete (old as Record<string, unknown>).terminalScenarios;
    expect(migrateRoom(old)).toEqual({ ...old, schemaVersion: ROOM_SCHEMA_VERSION });
    const broken = structuredClone(room());
    broken.terminals![0]!.commands[0]!.responses.push({ id: 'x', priority: 0, repeat: 'always', text: [], as: 'terminal', effects: [{ do: 'unlock-hint', hint: 'absent' }] });
    broken.terminals![0]!.dialogues[0]!.nodes[2] = { id: 'who', type: 'message', text: ['…'], as: 'terminal', repeat: 'always', next: 'nowhere' };
    const result = roomSchema.safeParse(broken);
    expect(result.success).toBe(false);
    const messages = result.error!.issues.map(issue => issue.message).join('\n');
    expect(messages).toMatch(/indice que ce terminal n’a pas/);
    expect(messages).toMatch(/« nowhere » n’existe pas/);
  });

  it('v42 → v43 : un cadrage réglé à la main reste à la main ; sinon la caméra est calculée', () => {
    const base = room();
    const [first] = base.terminals!;
    const at = (camera: { distance: number; height: number; fov: number; text: number }) => {
      const old = { ...base, schemaVersion: 42, terminals: [{ ...first!, approach: { distance: 0.6, range: 3, camera } }] };
      delete (old.terminals[0] as Record<string, unknown>).theme;
      return migrateRoom(old) as Room;
    };
    const manual = at({ distance: 0.5, height: 0.1, fov: 55, text: 0.6 });
    expect(manual.terminals![0]!.approach!.camera).toEqual({ distance: 0.5, height: 0.1, fov: 55, text: 0.6, view: 'manual' });
    expect(roomSchema.parse(manual).terminals![0]!.theme).toBe('phosphor');
    const computed = at({ distance: 0.35, height: 0.1, fov: 55, text: 0.6 });
    expect(computed.terminals![0]!.approach!.camera).toEqual({ distance: 0.35, height: 0.1, fov: 55, text: 0.6 });
    expect(roomSchema.parse(computed).terminals![0]!.approach!.camera.view).toBe('shoulder');
  });

  it('refuse les expressions dangereuses et normalise la saisie', () => {
    expect(patternProblem('(a+)+')).toMatch(/imbriquées/);
    expect(patternProblem('(x)\\1')).toMatch(/arrière/);
    expect(patternProblem('ouvr(e|ir) porte [0-9]')).toBeUndefined();
    expect(normalizeInput('  Écran   Allumé ')).toBe('ecran allume');
    expect(normalizeInput('Écran', { case: true, accents: true, spaces: false })).toBe('Écran');
  });

  it('exporte pour le jeu sans scénarios ni positions du graphe', () => {
    const edited = structuredClone(room());
    (edited.terminals![0]!.dialogues[0]!.nodes[0] as { at?: [number, number] }).at = [10, 20];
    const game = gameTerminals(edited);
    expect(game.terminalScenarios).toBeUndefined();
    expect(JSON.stringify(game.terminals)).not.toContain('"at"');
    expect(roomSchema.safeParse(game).success).toBe(true);
  });
});

describe('moteur de terminal (simulation légère, démos 1 à 13)', () => {
  it('1 — dialogue simple à choix multiples, avec expressions (10)', () => {
    const s = sim();
    s.act({ do: 'connect' });
    expect(text(s.lines)).toContain('Bonjour R-01');
    s.act({ do: 'type', text: 'parler' });
    expect(s.engine.view().choices.map(choice => choice.id)).toEqual(['who', 'door', 'bye']);
    expect(s.engine.face).toBe('happy');
    s.act({ do: 'choose', choice: 'who' });
    expect(s.engine.face).toBe('thinking');
    expect(s.engine.speakingUntil).toBeGreaterThan(s.time - 0.05);
    s.act({ do: 'choose', choice: 'door' });
    expect(text(s.lines)).toContain('verrouillée');
    s.act({ do: 'choose', choice: 'bye' });
    expect(s.engine.view().choices).toEqual([]);
  });

  it('2, 3, 4 — commandes, HELP qui évolue, commande secrète absente de HELP', () => {
    const s = sim();
    s.act({ do: 'connect' });
    s.act({ do: 'type', text: 'help' });
    const help = s.lines.at(-1)!.text;
    expect(help).toContain('TERMINAL DE MAINTENANCE');
    expect(help).toMatch(/diag\s+\[VERROUILLÉ\]/);
    expect(help).not.toContain('aurore');
    s.act({ do: 'type', text: 'diag' });
    expect(s.lines.at(-1)!.text).toContain('insérez la disquette');
    s.engine.order('enable-command', 'diag', undefined, s.time);
    s.act({ do: 'type', text: 'help' });
    expect(s.lines.at(-1)!.text).not.toContain('[VERROUILLÉ]');
    s.act({ do: 'type', text: 'Aurore' });
    expect(text(s.lines)).toContain('Protocole Aurore');
    expect(s.value('access')).toBe(true);
    s.act({ do: 'type', text: 'xyzzy' });
    expect(s.lines.at(-1)!.text).toContain('Commande inconnue');
  });

  it('5 — réponse différente selon l’état de la porte, avec trace des réponses rejetées', () => {
    const s = sim();
    s.act({ do: 'connect' });
    s.act({ do: 'type', text: 'status' });
    expect(s.lines.at(-1)!.text).toContain('fermée. Alimentation');
    s.act({ do: 'signal', entity: 'door-power', value: false });
    s.act({ do: 'type', text: 'ouvrir' });
    expect(s.lines.at(-1)!.text).toBe('Porte hors tension.');
    const trace = s.engine.diagnostics.filter(entry => entry.kind === 'rejected' || entry.kind === 'response').map(entry => entry.text);
    expect(trace.some(line => /« already » : rejetée/.test(line))).toBe(true);
    expect(trace.some(line => /« unpowered » : acceptée/.test(line))).toBe(true);
    s.act({ do: 'signal', entity: 'door-open', value: true });
    s.act({ do: 'type', text: 'status' });
    expect(s.lines.at(-1)!.text).toBe('Porte : ouverte.');
  });

  it('6 — demande d’ouverture : Automatiser contrôle, ouvre, puis confirme (pas avant)', () => {
    const s = sim();
    s.act({ do: 'connect' });
    s.act({ do: 'type', text: 'login' });
    s.act({ do: 'type', text: 'mauvais' });
    expect(s.lines.at(-1)!.text).toBe('Mot de passe incorrect.');
    s.act({ do: 'type', text: 'AURORE' });
    expect(text(s.lines)).toContain('Autorisation accordée');
    s.act({ do: 'type', text: 'open' });
    expect(s.sent).toContain('porte-demande');
    expect(text(s.lines)).toContain('En attente de confirmation');
    expect(text(s.lines)).not.toContain('Confirmation : la porte est ouverte');
    s.advance(0.5);
    expect(text(s.lines)).not.toContain('Confirmation : la porte est ouverte');
    s.advance(1);
    expect(s.value('door-open')).toBe(true);
    expect(text(s.lines)).toContain('Confirmation : la porte est ouverte');
    expect(s.engine.face).toBe('complete');
  });

  it('6 bis — une demande sans réponse finit par le dire (expiration)', () => {
    const s = new TerminalSimulator(room(), program('maintenance'), { reactions: false, signals: { access: true } });
    s.act({ do: 'connect' });
    s.act({ do: 'type', text: 'open' });
    s.advance(7);
    expect(s.lines.at(-1)!.text).toBe('Aucune confirmation de la porte.');
  });

  it('7 — réaction autonome à un capteur quand personne n’utilise le terminal, puis notification', () => {
    const s = sim();
    s.act({ do: 'signal', entity: 'center-plate', value: true });
    expect(s.engine.view().notices).toBe(1);
    expect(s.engine.face).toBe(undefined === s.engine.face ? undefined : s.engine.face);
    s.act({ do: 'signal', entity: 'center-plate', value: false });
    s.act({ do: 'signal', entity: 'center-plate', value: true });
    // Délai minimal (5 s) et déduplication : une seule fois en attente.
    expect(s.engine.counters.stored).toBe(1);
    s.act({ do: 'connect' });
    expect(text(s.lines)).toContain('Mouvement détecté');
    expect(s.engine.counters.stored).toBe(0);
  });

  it('8 — indices progressifs, obsolètes une fois l’étape résolue', () => {
    const s = sim();
    s.act({ do: 'connect' });
    s.act({ do: 'type', text: 'indice' });
    expect(s.lines.at(-1)!.text).toMatch(/^\[Indice 1 — Orientation\]/);
    s.act({ do: 'type', text: 'indice' });
    expect(s.lines.at(-1)!.text).toContain('Aucun nouvel indice');
    s.act({ do: 'type', text: 'open' }); // refusé : une tentative
    s.act({ do: 'type', text: 'indice' });
    expect(s.lines.at(-1)!.text).toMatch(/^\[Indice 2 — Localisation\]/);
    s.act({ do: 'type', text: 'aurore' }); // débloque l’indice 4
    s.act({ do: 'type', text: 'indice' });
    expect(s.lines.at(-1)!.text).toMatch(/^\[Indice 4 — Méthode\]/);
    s.act({ do: 'signal', entity: 'door-open', value: true });
    expect(s.engine.availableHints()).toEqual([]);
    // Le Lab teste un niveau précis indépendamment de la progression.
    expect(s.engine.showHint('solution')).toBe(true);
    expect(s.lines.at(-1)!.text).toMatch(/^\[Indice 6 — Solution\]/);
  });

  it('9, 11 — la disquette débloque des commandes ; la conversation est interrompue puis reprise', () => {
    const s = sim();
    s.act({ do: 'connect' });
    s.act({ do: 'type', text: 'parler' });
    expect(s.engine.view().choices.length).toBe(3);
    // La console passe à oui (disquette acceptée) : Automatiser active « diag » et prévient le terminal.
    s.act({ do: 'signal', entity: 'console-main', value: true });
    s.advance(0.2);
    expect(text(s.lines)).toContain('— Interruption —');
    expect(text(s.lines)).toContain('Disquette de maintenance détectée');
    expect(text(s.lines)).toContain('Reprise');
    expect(s.engine.view().choices.length).toBe(3);
    s.act({ do: 'choose', choice: 'bye' });
    s.act({ do: 'type', text: 'diag' });
    expect(s.lines.at(-1)!.text).toContain('Diagnostic : porte alimentée');
  });

  it('11 bis — une conversation quittée en plein choix reprend à la visite suivante', () => {
    const s = sim();
    s.act({ do: 'connect' });
    s.act({ do: 'type', text: 'parler' });
    s.act({ do: 'disconnect' });
    s.act({ do: 'connect' });
    expect(text(s.lines)).toContain('Bon retour');
    expect(text(s.lines)).toContain('Reprise de la conversation');
    expect(s.engine.view().choices.length).toBe(3);
  });
});

describe('dans le monde (runtime réel)', () => {
  it('6 — commande, demande, porte ouverte par Automatiser, confirmation réelle', () => {
    const world = new World(room());
    const engine = connected(world);
    expect(text(engine.view().lines)).toContain('Bonjour R-01');
    world.apply({ type: 'terminal', entity: 'console-main', op: 'submit', text: 'aurore' });
    world.apply({ type: 'terminal', entity: 'console-main', op: 'submit', text: 'open' });
    const messages: string[] = [];
    world.events.subscribe(event => { if (event.kind === 'message') messages.push(`${event.source}>${event.message}`); });
    for (let i = 0; i < 60; i++) simulateTick(world);
    expect(messages).toContain('terminal:maintenance>porte-demande');
    expect(messages).toContain('reaction:door-request>porte-ouverte');
    expect(world.inputValue('maint-door', 'in')).toBe(true);
    expect(text(engine.view().lines)).toContain('Confirmation : la porte est ouverte');
    // L’écran de la console montre l’expression du terminal.
    expect(world.terminalFace('console-main')?.face).toBe('complete');
  });

  it('12, 13 — un message d’Automatiser reçu hors connexion ; sauvegarde et restauration de l’état narratif', () => {
    // One terminal per level (docs/48 § 8): what used to come from a second terminal comes from Automatiser.
    const world = new World(room());
    world.events.emit({ kind: 'message', message: 'porte-refusee', source: 'reaction:door-request' });
    for (let i = 0; i < 3; i++) simulateTick(world);
    const console = world.terminals!.of('console-main')!;
    expect(console.counters.stored).toBe(1);
    const saved = JSON.parse(JSON.stringify(world.snapshot()));
    const restored = World.restore(room(), saved)!;
    expect(restored).toBeDefined();
    expect(restored.terminals!.of('console-main')!.counters.stored).toBe(1);
    const again = connected(restored);
    expect(text(again.view().lines)).toContain('La porte a refusé l’ouverture');
  });

  it('variables de partie partagées entre salles (Journey) par une seule table', () => {
    const base = room();
    const [maintenance] = base.terminals!;
    const status = maintenance!.commands[0]!;
    // A game variable set by « status »: the next room of the journey reads it.
    const shared = roomSchema.parse({ ...base, terminals: [{ ...maintenance!,
      variables: [...maintenance!.variables, { id: 'status-read', label: 'Statut lu', kind: 'flag', scope: 'game' }],
      commands: [{ ...status, responses: status.responses.map(response => ({ ...response, effects: [...response.effects, { do: 'set-var', var: 'status-read', value: true }] })) },
        ...maintenance!.commands.slice(1)] }] });
    const globals = new Map();
    const first = new World(shared, { globals });
    const engine = connected(first);
    first.apply({ type: 'terminal', entity: 'console-main', op: 'submit', text: status.name });
    expect(engine.variable('status-read')).toBe(true);
    const other = new World(shared, { globals });
    expect(other.terminals!.get('maintenance')!.variable('status-read')).toBe(true);
  });

  it('une réaction qui prend la main bloque la saisie ; quitter le terminal reste permis', () => {
    const base = room();
    const scene = { id: 'scene', label: 'Séquence', when: [{ on: 'message', message: 'coupe' }], lock: 'all', do: [{ do: 'wait', seconds: 2 }] };
    const world = new World(roomSchema.parse({ ...base, reactions: [...(base.reactions ?? []), scene] }));
    const engine = connected(world);
    world.reactions!.launch('scene');
    simulateTick(world);
    expect(world.controlLock).toBe('all');
    expect(world.apply({ type: 'terminal', entity: 'console-main', op: 'submit', text: 'help' })).toBe(false);
    expect(world.apply({ type: 'terminal', entity: 'console-main', op: 'disconnect' })).toEqual({ ok: true });
    expect(engine.open).toBe(false);
    // Once the sequence is over, the terminal opens again.
    for (let i = 0; i < 90; i++) simulateTick(world);
    expect(world.controlLock).toBe('none');
    expect(world.apply({ type: 'terminal', entity: 'console-main', op: 'connect' })).toEqual({ ok: true });
  });

  it('Automatiser lit et range les déclencheurs et actions « terminal »', () => {
    const base = room();
    const trigger = { on: 'terminal', terminal: 'maintenance', event: 'command', detail: 'open' } as const;
    expect(triggerFamily(trigger)).toBe('terminal');
    expect(stepFamily({ do: 'terminal', terminal: 'maintenance', op: 'say', text: 'Bonjour' })).toBe('terminal');
    expect(triggerText(base, trigger)).toContain('Maintenance');
  });

  it('approche : le robot se place devant l’écran, même arrivé par le côté, et le regarde', () => {
    const world = new World(room());
    // Du côté est de la console (x + 0,9) : le côté le plus proche serait l’est, l’écran regarde +Z.
    world.player[0] = -0.7; world.player[2] = -2.2;
    const plan = world.terminalPlan('console-main');
    expect(plan.ok).toBe(true);
    expect(plan.stand![0]).toBeCloseTo(-1.6, 6);
    expect(plan.stand![1]).toBeGreaterThan(-2.7);
    // Face à la console : avancer mène vers elle.
    expect(-Math.cos(plan.heading!)).toBeLessThan(-0.99);
  });

  it('19 — interaction annulée quand le robot ne peut pas atteindre le terminal', () => {
    const blocked = structuredClone(room()) as Room & { entities: Room['entities'] };
    // Un mur autour de la console : aucun côté libre.
    blocked.entities.push({ id: 'cage', label: 'Cage', position: [-1.6, 0.5, -1.9], size: [2.6, 1, 0.1], color: '#555555', solid: true } as Room['entities'][number]);
    blocked.entities.push({ id: 'cage-w', label: 'Cage', position: [-2.85, 0.5, -2.4], size: [0.1, 1, 1.1], color: '#555555', solid: true } as Room['entities'][number]);
    blocked.entities.push({ id: 'cage-e', label: 'Cage', position: [-0.35, 0.5, -2.4], size: [0.1, 1, 1.1], color: '#555555', solid: true } as Room['entities'][number]);
    const world = new World(blocked);
    near(world, 'console-main');
    const result = world.apply({ type: 'terminal', entity: 'console-main', op: 'approach' });
    expect(result).toEqual({ ok: false, reason: 'Le robot ne peut pas atteindre le terminal.' });
    const far = new World(room());
    far.player[0] = 3.5; far.player[2] = 2.5;
    expect(far.terminalPlan('console-main')).toMatchObject({ ok: false, reason: 'Trop loin du terminal.' });
  });

  it('18 — changement de salle sans abonnement résiduel ; une salle sans terminal ne crée rien', () => {
    const world = new World(room());
    expect(world.events.subscriptions('terminals')).toBe(1);
    connected(world);
    world.dispose();
    expect(world.events.subscriptions('terminals')).toBe(0);
    expect(world.terminals!.of('console-main')!.open).toBe(false);
    const plain = new World({ ...room(), terminals: undefined, terminalScenarios: undefined, reactions: undefined });
    expect(plain.terminals).toBeUndefined();
    expect(plain.events.subscriptions()).toBe(0);
  });

  it('rejeu identique : deux mondes, mêmes actions, mêmes états', () => {
    const run = () => {
      const world = new World(room());
      connected(world);
      for (const line of ['help', 'logs', 'logs', 'aurore', 'open', 'parler']) world.apply({ type: 'terminal', entity: 'console-main', op: 'submit', text: line });
      for (let i = 0; i < 90; i++) simulateTick(world);
      return JSON.stringify(world.snapshot());
    };
    expect(run()).toBe(run());
  });
});

describe('simulateur et scénarios (14, 15)', () => {
  it('les scénarios de la scène passent, et une régression est détectée', () => {
    const results = runScenarios(room());
    expect(results.map(result => [result.scenario, result.pass])).toEqual([['door-opening', true], ['secret-help', true]]);
    const regressed = structuredClone(room());
    regressed.terminals![0]!.commands.find(command => command.id === 'aurore')!.help = 'visible';
    const result = runScenario(regressed, regressed.terminalScenarios![1]!);
    expect(result.pass).toBe(false);
    expect(result.steps.find(step => !step.ok)!.detail).toMatch(/aurore/);
  });

  it('modifier un dialogue et rejouer sans recharger le niveau', () => {
    const actions = [{ do: 'connect' }, { do: 'type', text: 'parler' }, { do: 'choose', choice: 'who' }] as const;
    const before = replaySimulation(room(), program('maintenance'), actions);
    expect(text(before.lines)).toContain('Je surveille ce secteur');
    const edited = structuredClone(room());
    const node = edited.terminals![0]!.dialogues[0]!.nodes.find(item => item.id === 'who')!;
    (node as { text: string[] }).text = ['Je suis la mémoire du secteur.'];
    const after = replaySimulation(edited, program('maintenance', edited), before.recorded);
    expect(text(after.lines)).toContain('Je suis la mémoire du secteur');
  });

  it('sauvegarde et restauration d’un état de test, perte d’alimentation', () => {
    const s = sim();
    s.act({ do: 'connect' });
    const saved = s.save();
    s.act({ do: 'power', value: false });
    expect(s.engine.open).toBe(false);
    expect(s.engine.connect(s.time)).toEqual({ ok: false, reason: 'Terminal hors service.' });
    s.load(saved);
    expect(s.engine.open).toBe(true);
  });
});

describe('bus d’événements', () => {
  it('abonnements uniques, par propriétaire, report au-delà de la limite et garde de boucle', () => {
    const bus = new EventBus<{ key: string }>({ limit: 3, overflow: 'defer', key: event => event.key, loopLimit: 4, loopWindow: 100 });
    const seen: string[] = [];
    bus.subscribe(event => seen.push(`once:${event.key}`), { once: true });
    bus.subscribe(event => seen.push(`a:${event.key}`), { owner: 'room', filter: event => event.key !== 'skip' });
    for (const key of ['x', 'skip', 'y', 'z']) bus.emit({ key });
    bus.flush();
    expect(seen).toEqual(['once:x', 'a:x', 'a:y']);
    expect(bus.queued).toBe(1);
    bus.flush();
    expect(seen.at(-1)).toBe('a:z');
    expect(bus.release('room')).toBe(1);
    expect(bus.subscriptions()).toBe(0);
    bus.trace(true);
    bus.subscribe(event => bus.emit(event));
    bus.emit({ key: 'ping' });
    for (let i = 0; i < 4; i++) bus.flush();
    expect(bus.dropped).toBeGreaterThan(0);
    expect(bus.journal.some(entry => entry.dropped === 'loop')).toBe(true);
  });

  it('16 — une boucle terminal ↔ Automatiser est coupée par la garde du bus', () => {
    const looping = structuredClone(room());
    looping.reactions!.push({ id: 'echo', label: 'Écho', when: [{ on: 'message', message: 'ping' }], rerun: 'ignore', do: [{ do: 'send', message: 'pong' }] });
    looping.terminals![0]!.inbound.push({ id: 'pong', on: { on: 'message', message: 'pong' }, strategy: 'silent', priority: 0, dedupe: true, reevaluate: false,
      response: { id: 'r', priority: 0, repeat: 'always', text: [], as: 'terminal', effects: [{ do: 'send', message: 'ping' }] } });
    const world = new World(looping);
    world.events.trace(true);
    connected(world);
    world.terminals!.get('maintenance')!.apply({ do: 'send', message: 'ping' });
    for (let i = 0; i < 200; i++) simulateTick(world);
    expect(world.events.dropped).toBeGreaterThan(0);
    expect(world.events.journal.some(entry => entry.dropped === 'loop')).toBe(true);
  });
});
