export class EventBus<T> {
  private readonly pending: T[] = [];
  private readonly listeners = new Set<(event: T) => void>();

  subscribe(listener: (event: T) => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emit(event: T) {
    this.pending.push(event);
  }

  flush(limit = 256) {
    let count = 0;
    try {
      while (count < this.pending.length) {
        if (count >= limit) throw new Error('Limite de propagation des événements dépassée.');
        const event = this.pending[count++] as T;
        for (const listener of [...this.listeners]) listener(event);
      }
    } finally {
      this.pending.length = 0;
    }
  }
}

export class Registry<K, V> {
  private readonly entries = new Map<K, V>();

  register(key: K, value: V) {
    if (this.entries.has(key)) throw new Error(`Identifiant déjà enregistré : ${String(key)}`);
    this.entries.set(key, value);
  }

  get(key: K): V {
    const value = this.entries.get(key);
    if (value === undefined) throw new Error(`Identifiant inconnu : ${String(key)}`);
    return value;
  }
}

export class CommandBus<T extends { type: string }> {
  private readonly handlers = new Registry<string, (command: T) => boolean>();

  register(type: T['type'], handler: (command: T) => boolean) {
    this.handlers.register(type, handler);
  }

  dispatch(command: T): boolean {
    return this.handlers.get(command.type)(command);
  }
}
