/*
 * Lot EC-1, question 460 (greg, 2026-12-12): the video projectors already placed in the levels
 * become large flat screens. The screen keeps the projector's spot, turn and settings (its lamp,
 * a ZIA tint), hangs where the projector hung (same top) and takes the screen's size. The disk
 * projector of the photo puzzles (`photo-projector`) is another object and does not change.
 */

const SCREEN: [number, number, number] = [1.4, 0.95, 0.12];

function toScreen(entity: unknown): unknown {
  const item = entity as { model?: unknown; position?: unknown; size?: unknown } | null;
  if (!item || item.model !== 'ceiling-projector') return entity;
  const position = Array.isArray(item.position) && item.position.length === 3 ? item.position as number[] : undefined;
  const height = Array.isArray(item.size) && typeof item.size[1] === 'number' ? item.size[1] : 0.5;
  return {
    ...item,
    model: 'video-conference-screen',
    size: [...SCREEN],
    ...(position ? { position: [position[0], position[1]! + height / 2 - SCREEN[1] / 2, position[2]] } : {}),
  };
}

export default (document: Record<string, unknown>) => Array.isArray(document.entities)
  ? { ...document, entities: document.entities.map(toScreen) }
  : document;
