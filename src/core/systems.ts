/** A level document read once for every system: as it stands, and as text (wherever a word stands in it). */
export interface LevelText {
  readonly level: Readonly<Record<string, unknown>>;
  readonly text: string;
}

/** One system loaded on demand: its name in messages, where its code is, and which levels use it. */
export interface SystemRow<Code> {
  readonly label: string;
  readonly load: () => Promise<Code>;
  /**
   * Whether a level uses it. Read before validation (the document is not trusted yet) and again when
   * its room is built: in doubt, yes. A system only used through another one is found here too, since
   * its words are in the document (a terminal's message to an AI, a reaction that calls a lift).
   */
  readonly needs: (level: LevelText) => boolean;
  /**
   * Decoration only: the level plays the same without it, so a failed download leaves it out instead
   * of stopping the start. Whoever draws it asks `loaded` first.
   */
  readonly optional?: boolean;
}

const texts = new WeakMap<object, LevelText>();

function read(level: unknown): LevelText {
  if (!level || typeof level !== 'object') return { level: {}, text: '' };
  let found = texts.get(level);
  if (!found) texts.set(level, found = { level: level as Record<string, unknown>, text: JSON.stringify(level) });
  return found;
}

/**
 * The systems a level may use, one row each (ADR 0225, docs/153): the only way the game loads code on
 * demand. Their contract: everything a level uses is there before its first room is built (`load`), a
 * level that uses none of them downloads none, and a level never runs without what it uses (`of`), save
 * for `optional` decoration.
 * Systems do not know each other: any combination is the union of their rows.
 */
export class Systems<Codes extends object> {
  private readonly codes: Partial<Codes> = {};
  private readonly pending: { [K in keyof Codes]?: Promise<void> } = {};

  constructor(private readonly rows: { readonly [K in keyof Codes]: SystemRow<Codes[K]> }) {}

  get ids() {
    return Object.keys(this.rows) as (keyof Codes)[];
  }

  /** Puts in place code already in hand (tests, a module imported statically). */
  register<K extends keyof Codes>(id: K, code: Codes[K]) {
    this.codes[id] = code;
  }

  /** The code if it is there. */
  loaded<K extends keyof Codes>(id: K): Codes[K] | undefined {
    return this.codes[id];
  }

  /** The code, or an error that names the system. */
  get<K extends keyof Codes>(id: K): Codes[K] {
    const code = this.codes[id];
    if (!code) throw new Error(`Mécanisme non chargé : ${this.rows[id].label}. Le niveau ne peut pas démarrer sans lui.`);
    return code;
  }

  /** The code for a level: there, or an error when the level uses it, or nothing when it does not. */
  of<K extends keyof Codes>(id: K, level: unknown): Codes[K] | undefined {
    return this.codes[id] ?? (this.rows[id].needs(read(level)) ? this.get(id) : undefined);
  }

  /** The systems a level uses. */
  usedBy(level: unknown) {
    const document = read(level);
    return this.ids.filter(id => this.rows[id].needs(document));
  }

  /** Loads one system once; a failed download can be tried again. */
  async loadOne<K extends keyof Codes>(id: K): Promise<Codes[K]> {
    if (!this.codes[id]) {
      await (this.pending[id] ??= this.rows[id].load().then(code => { this.codes[id] ??= code; }).finally(() => { delete this.pending[id]; }));
    }
    return this.get(id);
  }

  /** Loads one system before a room; decoration that fails to download is left out. */
  private async bring(id: keyof Codes) {
    await (this.rows[id].optional ? this.loadOne(id).catch(() => undefined) : this.loadOne(id));
  }

  /** Loads what these levels use, together (the game, before the first room of a visit). */
  async load(levels: Iterable<unknown>) {
    const used = new Set([...levels].flatMap(level => this.usedBy(level)));
    await Promise.all([...used].map(id => this.bring(id)));
  }

  /** Every system (the Studio and the Lab, whose levels can use them all). */
  async loadAll() {
    await Promise.all(this.ids.map(id => this.bring(id)));
  }
}
