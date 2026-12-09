import { describe, expect, it } from 'vitest';
import fixture from '../src/content/reference.json';
import { archivesRoom } from './fixtures/scenes/archives-lab';
import { levelIssues } from '../src/content/level-checks';
import { ROOM_SCHEMA_VERSION, type Room } from '../src/content/room';
import { migrateRoom, roomSchema } from '../src/content/room-migrations';
import { levelSequence } from '../src/loading/boot-screen';
import { clearGameCookies, consoleFormat, cookieAssignment, createBrowserProtocol, gameCookies, type BrowserSink } from '../src/apps/browser-protocol';
import { roomFingerprint } from '../src/runtime/replay';
import { World } from '../src/runtime/world';

const room = (settings: unknown, extra: Record<string, unknown> = {}) =>
  roomSchema.safeParse({ ...fixture, schemaVersion: ROOM_SCHEMA_VERSION, settings, ...extra });
const message = (on: unknown, text = 'Journal fictif.') => ({ id: 'log-1', on, text });
const cookie = (value: string, on: unknown = { type: 'enter' }) => ({ id: 'cookie-1', on, name: 'agi-r-test', value });

describe('schéma v14 : chargement et Browser Protocol du niveau', () => {
  it('migre une salle v13 sans rien changer d’autre que la version, empreinte comprise', () => {
    expect(ROOM_SCHEMA_VERSION).toBeGreaterThanOrEqual(17);
    const old = { ...fixture, schemaVersion: 13 };
    expect(migrateRoom(old)).toEqual({ ...old, schemaVersion: ROOM_SCHEMA_VERSION });
    const parsed = roomSchema.parse(old);
    expect(parsed.settings).toBeUndefined();
    expect(roomFingerprint(parsed)).toBe(roomFingerprint(roomSchema.parse({ ...fixture, schemaVersion: ROOM_SCHEMA_VERSION })));
  });

  it('écran de chargement : 12 textes de 160 caractères au plus, identifiants valides', () => {
    const ok = room({ loading: { title: 'Secteur archives', transmissions: [{ id: 'a-1', text: 'Indexation…' }] } });
    expect(ok.success).toBe(true);
    expect(ok.data!.settings!.loading).toEqual({ title: 'Secteur archives', mode: 'mix', transmissions: [{ id: 'a-1', text: 'Indexation…' }] });
    expect(room({ loading: { mode: 'level', transmissions: [] } }).success).toBe(true);
    expect(room({ loading: { transmissions: Array.from({ length: 13 }, (_, i) => ({ id: `t-${i}`, text: 'x' })) } }).success).toBe(false);
    expect(room({ loading: { transmissions: [{ id: 't', text: 'x'.repeat(161) }] } }).success).toBe(false);
    expect(room({ loading: { mode: 'global' } }).success).toBe(false);
    expect(room({ loading: { html: '<b>' } }).success).toBe(false);
  });

  it('Browser Protocol : déclencheurs, styles fermés, cookies agi-r- bornés', () => {
    expect(room({ browserProtocol: { console: [message({ type: 'enter' })] } }).success).toBe(true);
    expect(room({ browserProtocol: { console: [message({ type: 'signal', entity: 'control' })] } }).success).toBe(true);
    // A style outside the closed list, or free CSS, is refused.
    expect(room({ browserProtocol: { console: [{ ...message({ type: 'enter' }), style: 'background:url(x)' }] } }).success).toBe(false);
    expect(room({ browserProtocol: { console: [{ ...message({ type: 'enter' }), level: 'error' }] } }).success).toBe(false);
    // Unknown entity, or an entity without a boolean output (a wall).
    expect(room({ browserProtocol: { console: [message({ type: 'signal', entity: 'nowhere' })] } }).success).toBe(false);
    expect(room({ browserProtocol: { console: [message({ type: 'signal', entity: 'floor' })] } }).success).toBe(false);
    expect(room({ browserProtocol: { cookies: [cookie('R01-B2')] } }).success).toBe(true);
    expect(room({ browserProtocol: { cookies: [{ ...cookie('R01'), name: 'session' }] } }).success).toBe(false);
    expect(room({ browserProtocol: { cookies: [cookie('a;b')] } }).success).toBe(false);
    expect(room({ browserProtocol: { cookies: [cookie('a b')] } }).success).toBe(false);
    expect(room({ browserProtocol: { cookies: [{ ...cookie('R01'), maxAgeDays: 30 }] } }).success).toBe(false);
    expect(room({ browserProtocol: { cookies: [1, 2, 3, 4, 5].map(i => ({ ...cookie('R01'), id: `c-${i}`, name: `agi-r-c${i}` })) } }).success).toBe(false);
    // Ids and names unique.
    expect(room({ browserProtocol: { console: [message({ type: 'enter' })], cookies: [{ ...cookie('X'), id: 'log-1' }] } }).success).toBe(false);
  });

  it('un cookie ne donne jamais la vraie réponse d’un terminal', () => {
    const archives = archivesRoom();
    const parse = (value: string) => roomSchema.safeParse({ ...archives, settings: { ...archives.settings, browserProtocol: { cookies: [cookie(value)] } } });
    expect(parse(' VERT ').success).toBe(false);
    expect(parse('R01-B2-ALPHA').success).toBe(true);
  });

  it('les réglages du niveau ne changent ni le monde ni son rejeu', () => {
    const plain = roomSchema.parse({ ...fixture, schemaVersion: 14 });
    const dressed = roomSchema.parse({ ...fixture, schemaVersion: 14, settings: {
      loading: { transmissions: [{ id: 'a', text: 'Bonjour' }] },
      browserProtocol: { console: [message({ type: 'enter' })], cookies: [cookie('R01')] },
    } });
    const a = new World(plain);
    const b = new World(dressed);
    for (const world of [a, b]) {
      world.interact('control');
      world.drive(0, 0, 1 / 30);
    }
    expect(b.snapshot()).toEqual(a.snapshot());
  });
});

describe('écran de chargement du niveau : ordre des messages', () => {
  const global = () => 'jeu';
  it('mix : les messages du niveau dans l’ordre, puis ceux du jeu', () => {
    const next = levelSequence({ mode: 'mix', texts: ['un', 'deux'] }, global);
    expect([next(), next(), next(), next()]).toEqual(['un', 'deux', 'jeu', 'jeu']);
  });
  it('level : les messages du niveau en boucle ; sans message, ceux du jeu', () => {
    const next = levelSequence({ mode: 'level', texts: ['un', 'deux'] }, global);
    expect([next(), next(), next(), next(), next()]).toEqual(['un', 'deux', 'un', 'deux', 'un']);
    expect(levelSequence({ mode: 'level', texts: [] }, global)()).toBe('jeu');
  });
});

describe('Browser Protocol : écriture seule', () => {
  const protocol = roomSchema.parse({ ...fixture, schemaVersion: 14, settings: { browserProtocol: {
    console: [message({ type: 'enter' }, 'Taux à 100 % : {code}'), { id: 'open', on: { type: 'signal', entity: 'control' }, style: 'glitch', level: 'warn', text: 'Ouvert.' }],
    cookies: [{ ...cookie('R01-B2'), maxAgeDays: 2 }],
  } } }).settings!.browserProtocol!;
  const sink = () => {
    const logs: [string, string, string][] = [];
    const cookies: string[] = [];
    const value: BrowserSink = { log: (level, format, css) => logs.push([level, format, css]), cookie: text => cookies.push(text) };
    return { logs, cookies, value };
  };

  it('écrit à l’entrée puis sur le signal, une seule fois chacun', () => {
    const out = sink();
    const bp = createBrowserProtocol(protocol, { path: '/AGI-R/', secure: true, sink: out.value });
    bp.enter();
    bp.enter();
    expect(out.logs).toEqual([['info', '%cTaux à 100 %% : {code}', expect.stringContaining('monospace')]]);
    expect(out.cookies).toEqual(['agi-r-test=R01-B2; Path=/AGI-R/; SameSite=Strict; Max-Age=172800; Secure']);
    bp.signal('control', false);
    bp.signal('control', 0.5);
    expect(out.logs).toHaveLength(1);
    bp.signal('control', true);
    bp.signal('control', true);
    expect(out.logs).toHaveLength(2);
    expect(out.logs[1]![0]).toBe('warn');
  });

  it('format console : le texte d’auteur garde ses % littéraux', () => {
    expect(consoleFormat('50% %c %s')).toBe('%c50%% %%c %%s');
  });

  it('cookie de session sans Max-Age, sans Secure en HTTP ; effacement des seuls cookies du jeu', () => {
    expect(cookieAssignment({ name: 'agi-r-x', value: 'A' }, '/', false)).toBe('agi-r-x=A; Path=/; SameSite=Strict');
    const source = 'theme=dark; agi-r-x=A; agi-r-y=B';
    expect(gameCookies(source)).toEqual([{ name: 'agi-r-x', value: 'A' }, { name: 'agi-r-y', value: 'B' }]);
    const out = sink();
    expect(clearGameCookies('/AGI-R/', out.value, source)).toBe(2);
    expect(out.cookies).toEqual(['agi-r-x=; Path=/AGI-R/; Max-Age=0; SameSite=Strict', 'agi-r-y=; Path=/AGI-R/; Max-Age=0; SameSite=Strict']);
  });
});

describe('vérification du niveau', () => {
  const base = roomSchema.parse({ ...fixture, schemaVersion: 14 });
  const texts = (value: Room) => levelIssues(value).map(issue => `${issue.severity}:${issue.text}`);

  it('salle de référence : aucun problème', () => {
    expect(levelIssues(base)).toEqual([]);
  });

  it('erreur : départ du robot dans un objet solide', () => {
    const control = base.entities.find(entity => entity.id === 'plinth')!;
    const issues = levelIssues({ ...base, spawn: [control.position[0], control.position[1] - control.size[1] / 2, control.position[2]] });
    expect(issues).toContainEqual(expect.objectContaining({ severity: 'error', entity: 'plinth' }));
  });

  it('capacité par disquette sans disquette ni console, Ghost sans terminal, chargement vide', () => {
    const issues = texts({ ...base, settings: { capabilities: { jump: 'disk' }, ghostProtocol: { enabled: true }, loading: { mode: 'level', transmissions: [] } } });
    expect(issues).toEqual([
      'warning:Saut « par disquette » : aucune disquette de la salle ne l’accorde (elle peut venir d’une autre salle de la campagne).',
      'warning:Ghost Protocol activé, mais aucun terminal n’a d’ancien code.',
      'warning:Écran de chargement « messages du niveau seulement » sans message : ceux du jeu s’affichent.',
    ]);
  });

  it('anciens codes en sommeil quand le niveau désactive Ghost Protocol', () => {
    const archives = archivesRoom();
    expect(texts({ ...archives, settings: undefined })).toEqual(['warning:Anciens codes en sommeil : Ghost Protocol est désactivé pour ce niveau (Terminal du relais).']);
    expect(levelIssues(archives)).toEqual([]);
  });
});
