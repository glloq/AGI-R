import type { startSession } from '../session';

type Session = ReturnType<typeof startSession>;

/**
 * The 3D view lent while a plan covers it (lots PV-1, PV-3, docs/91): the room neither draws nor
 * simulates, and comes back as it was. A rebuilt room (a room loaded, a model changed) has a new
 * session: `hold` lends its view again. Lent already (Meshs): the plan simply covers the view.
 */
export function viewLease() {
  let lease: { release(): void } | undefined;
  let from: Session | undefined;
  return {
    hold(session: Session) {
      if (from === session) return;
      this.letGo();
      try {
        if (!session.edit.lent) { lease = session.edit.lend(); from = session; }
      } catch { /* The view stays the room's: the plan covers it. */ }
    },
    letGo() {
      try { lease?.release(); } catch { /* A session already gone: nothing to give back. */ }
      lease = undefined;
      from = undefined;
    },
  };
}
