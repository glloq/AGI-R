// How the levels end (greg, 2026-12-26, docs/183): CLERK, busy at its counter, keeps R-01 waiting a
// moment, stamps its file, and the hatch of a duct opens beside it. It points at it, waves R-01 away and goes
// back to work. Driving over a spot of the duct that nothing shows finishes the level; the end table
// gives what the next level asks for. The plan of the level holds the duct (`hatch` on the side of the room, the other end `capped`).
import { CLERK_GESTURES } from '../clerk-gestures';
import type { content, DemoParts } from '../demos/demo-kit';
import type { Reaction } from '../reactions';
import type { Entity } from '../room';

export interface ClerkWayOut {
  /** Id of the counter; the ids of the rest start with it. */
  readonly clerk: string;
  /** Middle of the counter on the floor, and its quarter turns (0: R-01 stands south of it, 2: north). */
  readonly at: readonly [x: number, z: number];
  readonly turns: 0 | 1 | 2 | 3;
  /** How far in front of its counter it sees R-01 (m); 2.2 when absent: seen from far enough for the player to watch it work. */
  readonly range?: number;
  /** Id of the virtual camera of « Animer » that shows CLERK and the hatch together while it points; absent: the player's view. */
  readonly view?: string;
  /** Id of the duct in the plan, its hatch being on its first end. */
  readonly duct: string;
  /** Where the duct finishes the level, on its floor, clear of the hatch. */
  readonly exit: readonly [x: number, z: number];
  /** Something nobody sees that stops R-01 further on (middle on the floor, size x and z), where the duct seems to go on: draw it straight for some ten metres more. */
  readonly stop?: { readonly at: readonly [x: number, z: number]; readonly size: readonly [width: number, depth: number] };
  /** Name of the way out, line and word of the end table, group of the reactions in « Orchestrer ». */
  readonly label: string;
  readonly note: string;
  readonly answer: string;
  readonly group: string;
}

type Kit = Pick<ReturnType<typeof content>, 'put'>;
type Links = NonNullable<DemoParts['links']>;

export function clerkWayOut({ clerk, at, turns, range = 2.2, view, duct, exit, stop, label, note, answer, group }: ClerkWayOut) {
  const busy = (id: string, words: string, event: 'arrives' | 'stamps', steps: Reaction['do']) => ({ id: `${clerk}-${id}`, label: words, group, when: [{ on: 'clerk' as const, entity: clerk, event }], do: steps, rerun: 'restart' as const });
  return {
    entities: ({ put }: Kit) => {
      put('clerk', clerk, 'CLERK, guichet des départs', [at[0], at[1]], { mechanism: { type: 'clerk', range } }, turns);
      put('exit', `${clerk}-sortie`, label, [exit[0], exit[1]], { model: undefined, size: [0.46, 0.5, 0.46], position: [exit[0], 0.25, exit[1]], mechanism: { type: 'exit', locked: false, walk: true, note, answer } } as Partial<Entity>);
      if (stop) put('block', `${clerk}-bout`, 'Fond invisible du conduit', [stop.at[0], stop.at[1]], { mesh: { hidden: true }, solid: true, size: [stop.size[0], 0.5, stop.size[1]], position: [stop.at[0], 0.25, stop.at[1]] } as Partial<Entity>);
    },
    links: [{ from: clerk, to: `plan-duct-${duct}-hatch-1`, input: 'in' }] as Links,
    reactions: [
      // It finishes its line before it looks up: the wait of a real counter, a few seconds.
      busy('occupe', 'CLERK : finit sa ligne avant de lever la tête', 'arrives', [
        { do: 'clerk', entity: clerk, gesture: 'type', text: 'OCCUPE', seconds: 2.4 }, { do: 'wait', seconds: 2.4 }, { do: 'clerk', entity: clerk, gesture: 'patience', text: 'UN INSTANT' }]),
      // Its file stamped, R-01 is shown the hatch, waved away (greg, 2026-12-26), then no longer exists: back to work.
      busy('retravaille', 'CLERK : montre la sortie, chasse R-01, se remet au travail', 'stamps', [{ do: 'wait', seconds: 0.6 },
        { do: 'clerk', entity: clerk, gesture: 'point', text: 'SORTIE' }, { do: 'wait', seconds: CLERK_GESTURES.point.seconds },
        { do: 'clerk', entity: clerk, gesture: 'shoo', text: 'OUSTE' }, { do: 'wait', seconds: CLERK_GESTURES.shoo.seconds },
        { do: 'clerk', entity: clerk, gesture: 'type', text: 'OCCUPE', seconds: 60 }]),
      ...(view ? [busy('vue', 'CLERK : la caméra montre son geste et la trappe', 'stamps', [{ do: 'wait', seconds: 0.6 },
        { do: 'shot', camera: view, framing: 'medium', seconds: CLERK_GESTURES.point.seconds + CLERK_GESTURES.shoo.seconds }])] : []),
    ],
  };
}
