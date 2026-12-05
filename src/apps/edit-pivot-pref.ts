/**
 * Whether the pivot of the edit camera shows while the camera moves (button at the left of the bar
 * over the view). Kept in this browser; on by default; storage unavailable: on, not remembered.
 */
const KEY = 'agi-r-edit-pivot';

export function editPivotShown(): boolean {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}

export function setEditPivotShown(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {
    // Not remembered: the choice holds for this page.
  }
}
