import { trackTitle } from '../../content/animation/edit';
import { properties, type PropertyId } from '../../content/animation/properties';
import { animationConflicts, type AnimationConflict } from '../../content/animation/validate';
import type { Room } from '../../content/room';

/** How the game settles a property written by two tracks. */
export const conflictRule = (kind: AnimationConflict['kind']) => (kind === 'same-clip' ? 'dans une même animation, la piste la plus basse l’emporte'
  : kind === 'priority' ? 'la plus prioritaire l’emporte' : 'à priorité égale, la dernière lancée l’emporte');

/**
 * For the heads of the timeline: for each track of the clip, one line per property another
 * track writes too, with who and which rule decides. The Diagnostic pane lists the same conflicts
 * for the whole level.
 */
export function trackConflicts(room: Room, clipId: string, entityLabel: (id: string) => string): Map<string, string[]> {
  const lines = new Map<string, string[]>();
  const clips = room.animations?.clips ?? [];
  for (const conflict of animationConflicts(room)) {
    for (const writer of conflict.writers) {
      if (writer.clip !== clipId) continue;
      const others = conflict.writers.filter(other => other !== writer).map(other => {
        const clip = clips.find(item => item.id === other.clip);
        const track = clip?.tracks.find(item => item.id === other.track);
        return other.clip === clipId ? `la piste « ${track ? trackTitle(track) : other.track} »` : `« ${clip?.label ?? other.clip} »`;
      });
      const line = `${entityLabel(conflict.target)} · ${properties[conflict.property as PropertyId]?.label ?? conflict.property} : écrit aussi par ${[...new Set(others)].join(', ')} — ${conflictRule(conflict.kind)}.`;
      lines.set(writer.track, [...lines.get(writer.track) ?? [], line]);
    }
  }
  return lines;
}
