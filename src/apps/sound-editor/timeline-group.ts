type Position = { lane: number; delay: number };

// Translate by visible row rank (row IDs need not be consecutive). Never clamp a member.
export function groupPositions<T extends Position>(members: readonly T[], rows: readonly number[], delta: number, vertical: number) {
  const milliseconds = Math.round(delta * 1000);
  return members.map(clip => ({
    clip,
    before: { lane: clip.lane, delay: clip.delay },
    after: {
      lane: rows[rows.indexOf(clip.lane) + vertical] ?? -1,
      delay: (Math.round(clip.delay * 1000) + milliseconds) / 1000,
    },
  }));
}

// Validate against a complete projected state. A moving member vacates its old interval.
export function groupProblem<T extends Position>(tracks: readonly T[], rows: readonly number[],
  moves: ReturnType<typeof groupPositions<T>>, maxStart: number, intersects: (a: T, b: T) => boolean, redo = true) {
  const destinations = new Map<T, Position>();
  for (const { clip, before, after } of moves) {
    const expected = redo ? before : after;
    const next = redo ? after : before;
    if (!tracks.includes(clip) || clip.lane !== expected.lane || clip.delay !== expected.delay) return 'Sélection modifiée';
    if (!rows.includes(next.lane)) return 'Hors des pistes';
    if (next.delay < 0 || next.delay > maxStart) return 'Départ hors limites';
    destinations.set(clip, next);
  }
  const projected = tracks.map(clip => ({ ...clip, ...destinations.get(clip) }));
  for (let i = 0; i < tracks.length; i++) {
    if (!destinations.has(tracks[i]!)) continue;
    const candidate = projected[i]!;
    if (projected.some((other, j) => i !== j && candidate.lane === other.lane && intersects(candidate, other))) return 'Chevauchement';
  }
  return '';
}
