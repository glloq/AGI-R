import type { Entity, Mechanism, Room } from './room';

/**
 * CLERK, the clerk of transit (lot CLERK-1, docs/197, ADR 0269): a robot fixed to its counter that
 * looks at R-01's file, stamps it and opens the doors and hatches wired to it. It decides nothing by
 * itself: its input says whether the file is good, and each of its exits may ask for one more yes.
 */
export type ClerkMechanism = Extract<Mechanism, { type: 'clerk' }>;
/** What it tells the reactions; that it opened or shut is its output. */
export const clerkEvents = ['arrives', 'checks', 'stamps', 'denied', 'pestered', 'leaves', 'passed', 'hears'] as const;
export type ClerkEvent = (typeof clerkEvents)[number];
export const clerkEventWords: Readonly<Record<ClerkEvent, string>> = { arrives: 'reçoit R-01 à son guichet', checks: 'commence le contrôle', stamps: 'tamponne', denied: 'refuse le dossier', pestered: 'est dérangé pendant le contrôle', leaves: 'voit R-01 quitter le guichet', passed: 'a vu R-01 passer une sortie', hears: 'entend R-01 faire du bruit' };

/** Exits one counter may have, named A to D in the order of their wires. */
export const CLERK_EXITS = 4;
/** Characters of its display, and of the code the author gives it. */
export const CLERK_DISPLAY = 12;
export const CLERK_CODE = 7;
/** Characters of what it says when it turns a file down. */
export const CLERK_REFUSAL = 120;
/** Letters its display can draw. */
export const CLERK_TEXT = /^[A-Z0-9 -]*$/;

export type ClerkPhase = 'work' | 'greet' | 'check' | 'stamp' | 'denied' | 'open' | 'next';
/** How long each phase lasts (s); `work` and `open` last as long as nothing changes. */
export const CLERK_SECONDS = { greet: 1.2, check: 3.2, stamp: 1.7, denied: 3, next: 2 } as const;
/** When its hand reaches the red button, in `stamp`: its exits open then. */
export const CLERK_PRESS = 1.1;

/** The doors a counter opens: the wires that leave it, in order. */
export const clerkExits = (id: string, links: Room['links']) => links.filter(link => link.from === id && link.input === 'in').map(link => link.to);
/** What an exit asks for besides the file. */
export const exitCondition = (mechanism: ClerkMechanism, door: string) => mechanism.exits?.find(exit => exit.door === door)?.when;
export const exitLetter = (index: number) => 'ABCD'[index] ?? '';

/** What the display says. `open`: letters of the exits that are open; `call`: it waits for R-01 to present itself (E). */
export function clerkText(phase: ClerkPhase, seconds: number, code: string | undefined, open: string, call = false) {
  switch (phase) {
    case 'work': return 'OCCUPE';
    case 'greet': return call ? (seconds % 2 < 1 ? 'SUIVANT' : 'PRESENTER') : 'ATTENDRE';
    case 'check': return 'CONTROLE';
    case 'stamp': return seconds < CLERK_PRESS ? 'APTE' : 'VALIDE';
    case 'denied': return 'REFUSE';
    case 'next': return 'SUIVANT';
    case 'open': {
      // The code comes first and stays longest: R-01 must have the time to read it.
      const says: string[] = [...(code ? [`CODE ${code}`, `CODE ${code}`] : []), ...(open ? [`ACCES ${[...open].join(open.length > 3 ? '' : ' ')}`] : []), 'PASSER'];
      return says[Math.floor(seconds / 2) % says.length]!;
    }
  }
}

/** Whether an object is a counter. */
export const isClerk = (entity: Pick<Entity, 'mechanism'>): entity is Entity & { mechanism: ClerkMechanism } => entity.mechanism?.type === 'clerk';
