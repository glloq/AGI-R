import type { Entity } from '../content/room';
import type { World } from '../runtime/world';
import type { WorldAction } from '../runtime/world-snapshot';

export function openTerminal(
  host: HTMLElement, canvas: HTMLCanvasElement, world: World, entity: Entity,
  act: (action: WorldAction) => ReturnType<World['apply']> = action => world.apply(action),
  /** What the player saw, for the robot's notebook: the question, the unfolded hint, the accepted answer. */
  note?: (seen: { hint?: boolean; answer?: string }) => void,
) {
  const config = entity.mechanism;
  if (config?.type !== 'terminal') return;
  const dialog = document.createElement('dialog');
  dialog.setAttribute('aria-label', entity.label);
  dialog.innerHTML = `
    <form>
      <h2></h2>
      <p data-question></p>
      <label>Réponse <input type="text" maxlength="80" required autofocus></label>
      <button type="submit">Valider</button>
      <button type="button" data-close>Fermer</button>
      <details><summary>Indice</summary><p data-hint></p></details>
      <p data-answer-result role="status"></p>
    </form>`;
  dialog.querySelector('h2')!.textContent = entity.label;
  dialog.querySelector('[data-question]')!.textContent = config.prompt;
  const hint = dialog.querySelector('details')!;
  hint.hidden = !config.hint;
  dialog.querySelector('[data-hint]')!.textContent = config.hint ?? '';
  const result = dialog.querySelector('[data-answer-result]')!;
  note?.({});
  hint.addEventListener('toggle', () => { if (hint.open) note?.({ hint: true }); });
  if (world.active(entity.id)) result.textContent = 'Terminal déjà validé.';
  dialog.querySelector('form')!.onsubmit = event => {
    event.preventDefault();
    const value = dialog.querySelector('input')!.value;
    const response = act({ type: 'answer', entity: entity.id, text: value });
    if (response === 'accepted') {
      result.textContent = 'Réponse acceptée.';
      note?.({ answer: value });
    }
    else if (response === 'incorrect') result.textContent = 'Réponse incorrecte.';
    else result.textContent = 'Commande indisponible.';
  };
  dialog.querySelector<HTMLButtonElement>('[data-close]')!.onclick = () => dialog.close();
  dialog.addEventListener('close', () => {
    dialog.remove();
    if (canvas.isConnected) canvas.focus();
  }, { once: true });
  host.append(dialog);
  dialog.showModal();
  return dialog;
}
