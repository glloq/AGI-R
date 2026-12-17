import './modal-cross.css';

/**
 * The same way out of every window of the Lab (lot LAB-1, greg 2026-12-16): a red cross in the top
 * right corner, beside the « Fermer » button the windows keep at the bottom right. Added to each
 * modal of the Lab as it appears (`dialog.studio-modal`), except those that already have their own
 * (the plan 2D, the model import, the mini-games). The cross's name does not contain « Fermer »:
 * the button at the bottom keeps that name.
 */
const OWN_CROSS = '[data-modal-cross], [data-plan-close], [data-model-close], .mg-cross';

export function addModalCross(dialog: HTMLDialogElement) {
  if (dialog.querySelector(OWN_CROSS)) return;
  const cross = document.createElement('button');
  cross.type = 'button';
  cross.className = 'modal-cross';
  cross.dataset.modalCross = '';
  cross.textContent = '✕';
  cross.setAttribute('aria-label', 'Quitter la fenêtre');
  cross.title = 'Fermer (Échap)';
  cross.onclick = () => {
    // Like Échap: the window's own cancel handlers run (a dialog may refuse or tidy up).
    if (dialog.dispatchEvent(new Event('cancel', { cancelable: true }))) dialog.close();
  };
  dialog.prepend(cross);
  // « Fermer » closes the row of buttons at the bottom right.
  for (const button of dialog.querySelectorAll<HTMLButtonElement>('button')) {
    if (button.textContent?.trim() === 'Fermer') button.classList.add('modal-close-end');
  }
}

/** Adds the cross to the Lab's modals present now and to those added later. */
export function watchModalCrosses(root: ParentNode & Node = document.body) {
  const visit = (node: Node) => {
    if (!(node instanceof Element)) return;
    if (node instanceof HTMLDialogElement && node.classList.contains('studio-modal')) addModalCross(node);
    for (const dialog of node.querySelectorAll<HTMLDialogElement>('dialog.studio-modal')) addModalCross(dialog);
  };
  visit(root as Element);
  const observer = new MutationObserver(records => {
    for (const record of records) for (const node of record.addedNodes) visit(node);
  });
  observer.observe(root, { childList: true, subtree: true });
  return () => observer.disconnect();
}
