import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { archivesRoom } from './fixtures/scenes/archives-lab';
import { type Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { GHOST_MESSAGE, World } from '../src/runtime/world';

const terminalOf = (room: Room) => room.entities.find(entity => entity.id === 'terminal')!;
/** The archives room with the terminal's mechanism and the level's Ghost settings replaced. */
function variant(terminal: Record<string, unknown>, ghostProtocol?: Record<string, unknown>) {
  const room = archivesRoom();
  return roomSchema.safeParse({
    ...room,
    settings: ghostProtocol ? { ghostProtocol } : undefined,
    entities: room.entities.map(entity => entity.id === 'terminal' ? { ...entity, mechanism: { ...entity.mechanism, ...terminal } } : entity),
  });
}
function near(world: World) {
  world.player.splice(0, 3, 0, 0, 1.45);
  world.drive(0, 0, 1 / 30);
}

describe('Ghost Protocol : schéma', () => {
  it('accepte 1 à 4 anciens codes et un message facultatif', () => {
    expect(variant({ ghost: { answers: ['ANCIEN-1'] } }, { enabled: true }).success).toBe(true);
    expect(variant({ ghost: { answers: ['A', 'B', 'C', 'D', 'E'] } }).success).toBe(false);
    expect(variant({ ghost: { answers: [] } }).success).toBe(false);
    expect(variant({ ghost: { answers: ['A'], message: 'x'.repeat(241) } }).success).toBe(false);
    expect(variant({ ghost: { answers: ['A'], extra: true } }).success).toBe(false);
    expect(variant({}, { enabled: 'oui' }).success).toBe(false);
  });

  it('refuse un ancien code égal à une vraie réponse ou à un autre, après normalisation', () => {
    expect(variant({ ghost: { answers: [' VERT '] } }).success).toBe(false);
    expect(variant({ ghost: { answers: ['Relais', 'relais'] } }).success).toBe(false);
    expect(variant({ ghost: { answers: ['été', 'été'] } }).success).toBe(false);
  });
});

describe('Ghost Protocol : terminal', () => {
  it('niveau activé : un ancien code reçoit le message sans rien changer', () => {
    const world = new World(archivesRoom());
    near(world);
    const before = JSON.stringify(world.snapshot());
    expect(world.apply({ type: 'answer', entity: 'terminal', text: ' r01-b2-alpha ' })).toBe('ghost');
    expect(JSON.stringify(world.snapshot())).toBe(before);
    expect(world.active('indicator')).toBe(false);
    expect(world.ghostMessage('terminal')).toContain('ancienne installation');
    expect(world.apply({ type: 'answer', entity: 'terminal', text: 'mauvais' })).toBe('incorrect');
    expect(world.apply({ type: 'answer', entity: 'terminal', text: 'Vert' })).toBe('accepted');
    expect(world.active('indicator')).toBe(true);
    // A solved terminal keeps its state when an old code is typed again.
    expect(world.apply({ type: 'answer', entity: 'terminal', text: 'RELAIS-7741' })).toBe('ghost');
    expect(world.active('indicator')).toBe(true);
  });

  it('niveau non activé : les anciens codes sont de simples erreurs (configuration conservée)', () => {
    const parsed = variant({}, { enabled: false });
    expect(parsed.success).toBe(true);
    const world = new World(parsed.data!);
    near(world);
    expect(world.apply({ type: 'answer', entity: 'terminal', text: 'R01-B2-ALPHA' })).toBe('incorrect');
    expect(terminalOf(world.room).mechanism).toMatchObject({ ghost: { answers: ['R01-B2-ALPHA', 'RELAIS-7741'] } });
  });

  it('hors de portée : indisponible, même pour un ancien code', () => {
    const world = new World(archivesRoom());
    world.player.splice(0, 3, 2, 0, 2);
    expect(world.apply({ type: 'answer', entity: 'terminal', text: 'R01-B2-ALPHA' })).toBe('unavailable');
  });

  it('message : celui du terminal, sinon celui du niveau, sinon le message générique', () => {
    const own = variant({ ghost: { answers: ['X'], message: 'Message du terminal.' } }, { enabled: true, message: 'Message du niveau.' });
    expect(new World(own.data!).ghostMessage('terminal')).toBe('Message du terminal.');
    const level = variant({ ghost: { answers: ['X'] } }, { enabled: true, message: 'Message du niveau.' });
    expect(new World(level.data!).ghostMessage('terminal')).toBe('Message du niveau.');
    const generic = variant({ ghost: { answers: ['X'] } }, { enabled: true });
    expect(new World(generic.data!).ghostMessage('terminal')).toBe(GHOST_MESSAGE);
  });

  it('rejeu déterministe : même suite d’actions, même état', () => {
    const run = () => {
      const world = new World(archivesRoom());
      near(world);
      const results = ['R01-B2-ALPHA', 'non', 'vert', 'RELAIS-7741'].map(text => world.apply({ type: 'answer', entity: 'terminal', text }));
      return { results, state: JSON.stringify(world.snapshot()) };
    };
    expect(run()).toEqual(run());
  });
});

describe('Ghost Protocol : archives statiques', () => {
  const root = 'public/archives';
  const files = (dir: string): string[] => readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : [path];
  });

  it('les archives sont du texte court, sans vraie réponse, et contiennent les anciens codes', () => {
    const archive = files(root);
    expect(archive.length).toBeGreaterThan(0);
    const text = archive.map(path => {
      expect(path).toMatch(/\.(txt|json)$/);
      const content = readFileSync(path, 'utf8');
      expect(Buffer.byteLength(content), path).toBeLessThanOrEqual(16 * 1024);
      return content;
    }).join('\n');
    const terminal = terminalOf(archivesRoom()).mechanism;
    if (terminal?.type !== 'terminal') throw new Error('terminal attendu');
    for (const answer of terminal.answers) expect(text.toLowerCase()).not.toMatch(new RegExp(`\\b${answer}\\b`));
    for (const code of terminal.ghost!.answers) expect(text).toContain(code);
  });

  it('aucun code du jeu ne charge les archives', () => {
    const sources = files('src').filter(path => /\.(ts|json|css|html)$/.test(path));
    for (const path of [...sources, 'index.html', 'studio/index.html']) expect(readFileSync(path, 'utf8'), path).not.toMatch(/archives\/r01|\/archives\//);
  });
});
