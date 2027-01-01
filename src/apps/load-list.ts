import { LAB_START } from '../content/lab-catalog';

/**
 * « Charger » condensed (lot OUTILS-2, greg's note 4): the levels of the Lab as a list of names, one
 * click opens one and closes the window; a click outside the window closes it, and the header's
 * button opens it and closes it again. The scene select stays (the Lab's loading reads it), hidden. The empty room
 * the Lab opens on is no map to load: it is left out, even while it is open.
 */
export function mountLoadList(dialog: HTMLDialogElement, select: HTMLSelectElement) {
  const list = document.createElement('div');
  list.className = 'load-levels';
  list.dataset.loadLevels = '';
  select.closest('[data-load-scene-row]')?.after(list);

  function render() {
    list.replaceChildren();
    const groups = select.querySelectorAll('optgroup').length ? [...select.querySelectorAll('optgroup')] : [select];
    for (const group of groups) {
      const options = [...group.querySelectorAll('option')].filter(option => option.value !== LAB_START);
      if (!options.length) continue;
      const section = document.createElement('section');
      if (group instanceof HTMLOptGroupElement) {
        const title = document.createElement('h3');
        title.textContent = group.label;
        section.append(title);
      }
      const items = document.createElement('ul');
      for (const option of options) {
        const item = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.loadLevel = option.value;
        button.textContent = option.textContent;
        if (option.value === select.value) button.setAttribute('aria-current', 'true');
        button.onclick = () => {
          dialog.close();
          if (select.value === option.value) return;
          select.value = option.value;
          select.dispatchEvent(new Event('change'));
        };
        item.append(button);
        items.append(item);
      }
      section.append(items);
      list.append(section);
    }
  }
  // Listed afresh each time the window opens (a scene opened by its link joins the list).
  new MutationObserver(() => { if (dialog.open) render(); }).observe(dialog, { attributes: true, attributeFilter: ['open'] });
  // A click on the backdrop (outside the window's box) closes it.
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    const inside = event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
    if (!inside) dialog.close();
  });
  render();
  return { render };
}
