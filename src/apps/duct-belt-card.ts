// The belt of a duct in buttons (lot CONDUITS-27, greg 2026-12-31 « changer ce réglage depuis l'inspecteur, de
// façon simple ») : one card for the « Conduits » tool, its next duct and the inspector of any part of a duct.
import { DUCT_BELT_SPEEDS, DUCT_LEAN_HEIGHT } from '../content/duct-belt';
import { ductHeight, type PlanDuct } from '../content/floor-plan-ducts';
import type { BeltLook } from '../content/conveyor-look';
import { BELT_LOOKS } from '../content/conveyor-look-names';

const WAYS = [[0, '○', 'Aucun', 'Pas de tapis'], [1, '→', 'Vers l’arrivée', 'Porte R-01 du départ vers l’arrivée du conduit'], [-1, '←', 'Vers le départ', 'Porte R-01 de l’arrivée vers le départ du conduit']] as const;
const SPEEDS = [['slow', 'Lent'], ['normal', 'Normal'], ['fast', 'Rapide']] as const;
const metres = (value: number) => `${String(value).replace('.', ',')} m/s`;

/** The way and the speed of a belt, `now` its speed from the start to the end of the duct, 0 for none. */
export function beltButtons(now: number) {
  const speed = Math.abs(now);
  return `<div class="duct-mouth" data-duct-belt-now="${now}"><div class="duct-ends duct-three" role="group" aria-label="Sens du tapis roulant">${WAYS.map(([way, icon, name, help]) => `<button type="button" data-duct-belt-way="${way}" aria-pressed="${Math.sign(now) === way}" title="${help}"><b aria-hidden="true">${icon}</b>${name}</button>`).join('')}</div>
    ${now ? `<div class="duct-gauges" role="group" aria-label="Vitesse du tapis roulant">${SPEEDS.map(([key, name]) => `<button type="button" data-duct-belt-speed="${DUCT_BELT_SPEEDS[key]}" aria-pressed="${Math.abs(speed - DUCT_BELT_SPEEDS[key]) < 1e-6}" title="${metres(DUCT_BELT_SPEEDS[key])}">${name}</button>`).join('')}</div>` : ''}</div>`;
}
/** A press on those buttons: the speed asked for. */
export function wireBeltButtons(root: ParentNode, now: number, change: (speed: number) => void) {
  const speed = Math.abs(now) || DUCT_BELT_SPEEDS.normal;
  for (const button of root.querySelectorAll<HTMLButtonElement>('[data-duct-belt-way]')) button.onclick = () => change(Number(button.dataset.ductBeltWay) * speed || 0);
  for (const button of root.querySelectorAll<HTMLButtonElement>('[data-duct-belt-speed]')) button.onclick = () => change((Math.sign(now) || 1) * Number(button.dataset.ductBeltSpeed));
}

/** A duct with a belt at `speed` (0: none). A first belt turns in curves (docs/223); the ones already laid keep their corners. */
export const withDuctBelt = (duct: PlanDuct, speed: number): Record<string, unknown> =>
  ({ ...duct, belt: speed || undefined, ...(speed && !duct.belt ? { beltCurve: duct.beltCurve ?? {} } : speed ? {} : { beltCurve: undefined }) });

/** Everything about a duct's belt; `here`: the row of the side clicked, when there is one. */
export function beltCard(duct: PlanDuct, here = '') {
  return `<section class="duct-part" data-duct-belt-card title="Un tapis roulant au fond du conduit : il monte, descend et tourne avec lui, et porte R-01. Un seul ordre dans « Orchestrer » (« … · tout le tapis ») le met en marche, l’arrête ou l’inverse en entier"><h5>Tapis roulant</h5>
    ${beltButtons(duct.belt ?? 0)}
    ${duct.belt ? `${here}<label class="duct-row" title="L’aspect de la bande (lot TAPIS-2)">Aspect du tapis <select data-duct-belt-look>${BELT_LOOKS.map(([value, label, help]) => `<option value="${value}" title="${help}"${value === (duct.beltLook ?? 'chevron') ? ' selected' : ''}>${label}</option>`).join('')}</select></label>${turnRow(duct)}` : ''}
  </section>`;
}
/** Its controls; `patch` changes the duct's fields, the undefined ones dropped. */
export function wireBeltCard(root: ParentNode, duct: PlanDuct, patch: (make: (duct: PlanDuct) => Record<string, unknown>) => void) {
  wireBeltButtons(root, duct.belt ?? 0, speed => patch(item => withDuctBelt(item, speed)));
  const turns = root.querySelector<HTMLSelectElement>('[data-duct-belt-turns]');
  if (turns) turns.onchange = () => patch(item => ({ ...item, beltCurve: turns.value === 'square' ? undefined : turns.value === 'curve' ? {} : { bank: Number(turns.value) } }));
  const look = root.querySelector<HTMLSelectElement>('[data-duct-belt-look]');
  if (look) look.onchange = () => patch(item => ({ ...item, beltLook: look.value === 'chevron' ? undefined : look.value as BeltLook }));
}

/** How its belt turns at its corners (docs/223): square, curved, or leaning where the duct is high enough. */
function turnRow(duct: PlanDuct) {
  const along = duct.points.slice(1).map((point, index) => Math.abs(point[0] - duct.points[index]![0]) > 1e-6);
  if (!along.some((x, index) => index > 0 && x !== along[index - 1])) return '';
  const high = ductHeight(duct) >= DUCT_LEAN_HEIGHT - 1e-6;
  const bank = duct.beltCurve?.bank;
  const now = !duct.beltCurve ? 'square' : bank === undefined ? 'curve' : String(bank);
  const leans: [string, string][] = [['10', 'courbes, peu relevés (10°)'], ['18', 'courbes, relevés (18°)'], ['26', 'courbes, très relevés (26°)']];
  if (bank !== undefined && !leans.some(([value]) => value === now)) leans.push([now, `courbes, relevés (${now}°)`]);
  const options = [['square', 'à angle droit, bord relevé'], ['curve', 'courbes, à plat'], ...leans];
  const lowest = Math.round(DUCT_LEAN_HEIGHT * 100);
  return `<label class="duct-row" title="La bande tourne en arrondi dans les coins. Relevée, elle retient R-01 à grande vitesse : il faut un conduit d’au moins ${lowest} cm de haut. Un coin où le conduit monte reste à angle droit.">Virages du tapis <select data-duct-belt-turns>${options.map(([value, label]) => `<option value="${value}"${value === now ? ' selected' : ''}${!high && Number(value) && value !== now ? ' disabled' : ''}>${label}</option>`).join('')}</select></label>${high ? '' : `<p class="hint" data-duct-belt-low>${bank === undefined ? 'Virages relevés' : 'Ce conduit est trop bas, ses virages restent à plat : relevés'} à partir de ${lowest} cm de haut.</p>`}`;
}
