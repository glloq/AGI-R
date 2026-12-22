/** Low-spec reference admission budget, at a fixed 30 Hz simulation tick.
 * A decision costs at most one sight query and six short probes. Reserve the
 * entire decision before admitting it, never fake a blocked probe on exhaustion.
 * Physics/commands/contact have their own World tick, unrelated to this budget.
 */
export const SLIME_DECISION_BUDGET = 8;
export interface SlimeDecisionQueue { cursor: number }

/** Callbacks are bound once to the room/actor list. The queue visits at most count
 * indices, skips disabled/not-due entries, and admits at most budget decisions.
 * The next tick resumes just after the last inspected index. No work/array allocation.
 * List count/order may change only at safe world boundaries.
 */
export function runSlimeDecisionBudget(
  queue: SlimeDecisionQueue,
  count: number,
  due: (index: number) => boolean,
  decide: (index: number) => void,
  budget = SLIME_DECISION_BUDGET,
): number {
  if (count<=0) {queue.cursor=0;return 0;}
  if (budget<=0) return 0;
  let index=((queue.cursor%count)+count)%count;
  let admitted=0;
  for (let scanned=0;scanned<count && admitted<budget;scanned++) {
    const current=index;
    index++;
    if (index===count) index=0;
    if (!due(current)) continue;
    decide(current);
    admitted++;
  }
  queue.cursor=index;
  return admitted;
}
