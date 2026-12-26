// How the levels end (greg, 2026-12-26, docs/183): CLERK, busy at its counter, keeps R-01 waiting a
// moment, stamps its file, and the hatch of a duct opens beside it. Driving to the end of the duct
// finishes the level; the end table gives what the next level asks for. The plan of the level holds
// the duct (`hatch` on the side of the room, the other end `capped`).
import type { content, DemoParts } from '../demos/demo-kit';
import type { Reaction } from '../reactions';
import type { Entity } from '../room';

export interface ClerkWayOut {
  /** Id of the counter; the ids of the rest start with it. */
  readonly clerk: string;
  /** Middle of the counter on the floor, and its quarter turns (0: R-01 stands south of it, 2: north). */
  readonly at: readonly [x: number, z: number];
  readonly turns: 0 | 1 | 2 | 3;
  /** Id of the duct in the plan, its hatch being on its first end. */
  readonly duct: string;
  /** Where the duct finishes the level, on its floor, clear of the hatch. */
  readonly exit: readonly [x: number, z: number];
  /** Name of the way out, line and word of the end table, group of the reactions in « Orchestrer ». */
  readonly label: string;
  readonly note: string;
  readonly answer: string;
  readonly group: string;
}

type Kit = Pick<ReturnType<typeof content>, 'put'>;
type Links = NonNullable<DemoParts['links']>;

export function clerkWayOut({ clerk, at, turns, duct, exit, label, note, answer, group }: ClerkWayOut) {
  const busy = (id: string, words: string, event: 'arrives' | 'stamps', steps: Reaction['do']) => ({ id: `${clerk}-${id}`, label: words, group, when: [{ on: 'clerk' as const, entity: clerk, event }], do: steps, rerun: 'restart' as const });
  return {
    entities: ({ put }: Kit) => {
      // Seen from far enough for the player to watch it work over its counter.
      put('clerk', clerk, 'CLERK, guichet des départs', [at[0], at[1]], { mechanism: { type: 'clerk', range: 2.2 } }, turns);
      put('exit', `${clerk}-sortie`, label, [exit[0], exit[1]], { model: 'exit-hatch', size: [0.46, 0.03, 0.3], position: [exit[0], 0.015, exit[1]], mechanism: { type: 'exit', locked: false, walk: true, note, answer } } as Partial<Entity>);
    },
    links: [{ from: clerk, to: `plan-duct-${duct}-hatch-1`, input: 'in' }] as Links,
    reactions: [
      // It finishes its line before it looks up: the wait of a real counter, a few seconds.
      busy('occupe', 'CLERK : finit sa ligne avant de lever la tête', 'arrives', [
        { do: 'clerk', entity: clerk, gesture: 'type', text: 'OCCUPE', seconds: 2.4 }, { do: 'wait', seconds: 2.4 }, { do: 'clerk', entity: clerk, gesture: 'patience', text: 'UN INSTANT' }]),
      // Its file stamped and the hatch shown, R-01 no longer exists: back to work.
      busy('retravaille', 'CLERK : se remet au travail', 'stamps', [{ do: 'wait', seconds: 4 }, { do: 'clerk', entity: clerk, gesture: 'type', seconds: 60 }]),
    ],
  };
}
