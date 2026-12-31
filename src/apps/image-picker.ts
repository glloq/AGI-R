/**
 * Picture tiles for a `<select>`: the select stays the source of truth (keyboard, tests, forms)
 * and the tiles mirror its options. Clicking a tile selects its option, fires `change` and calls
 * `picked` (the inspector applies the change at once). A picture is painted when its tile is first on
 * screen, and cached: the inspector opens with six pickers, most of them folded or hidden.
 */
export function imagePicker(select: HTMLSelectElement, picture: (value: string) => HTMLCanvasElement | string | undefined, picked?: () => void, captions = false) {
  const grid = document.createElement('div');
  grid.className = captions ? 'image-picker image-picker-large' : 'image-picker';
  grid.setAttribute('role', 'group');
  grid.dataset.picker = select.getAttributeNames().find(name => name.startsWith('data-'))?.slice(5) ?? '';
  (select.closest('label') ?? select).after(grid);
  const urls = new Map<string, string>();
  let signature = '';

  function image(value: string) {
    let url = urls.get(value);
    if (url === undefined) {
      const painted = picture(value);
      url = typeof painted === 'string' ? painted : painted?.toDataURL('image/png') ?? '';
      urls.set(value, url);
    }
    return url;
  }

  const seen = typeof IntersectionObserver === 'undefined' ? undefined : new IntersectionObserver(entries => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      seen!.unobserve(target);
      paint(target as HTMLButtonElement);
    }
  }, { rootMargin: '200px' });

  function paint(button: HTMLButtonElement) {
    const value = button.dataset.value!;
    const url = image(value);
    if (url) setPicture(value, url);
  }

  function rebuild() {
    seen?.disconnect();
    grid.replaceChildren();
    for (const option of select.options) {
      const button = document.createElement('button');
      button.type = 'button';
      button.title = option.text;
      button.dataset.value = option.value;
      const url = seen ? urls.get(option.value) : image(option.value);
      if (url) {
        const img = document.createElement('img');
        img.src = url;
        img.alt = '';
        button.append(img);
      } else if (captions) {
        button.append(Object.assign(document.createElement('span'), { className: 'image-picker-blank' }));
      } else {
        button.append(Object.assign(document.createElement('span'), { className: 'image-picker-text', textContent: option.text.slice(0, 14) }));
      }
      if (captions) button.append(Object.assign(document.createElement('span'), { className: 'image-picker-caption', textContent: option.text }));
      button.onclick = () => {
        select.value = option.value;
        select.dispatchEvent(new Event('change', { bubbles: true }));
        refresh();
        picked?.();
      };
      grid.append(button);
      if (seen && url === undefined) seen.observe(button);
    }
  }

  /** Re-reads the options (rebuilds when they changed) and the selected value. */
  function refresh() {
    const next = [...select.options].map(option => `${option.value}=${option.text}`).join('|');
    if (next !== signature) {
      signature = next;
      rebuild();
    }
    for (const button of grid.querySelectorAll<HTMLButtonElement>('button')) button.setAttribute('aria-pressed', String(button.dataset.value === select.value));
    grid.hidden = select.disabled || Boolean(select.closest('[hidden]'));
  }

  /** Sets a picture rendered later (asynchronous thumbnails). */
  function setPicture(value: string, url: string) {
    urls.set(value, url);
    const button = [...grid.querySelectorAll<HTMLButtonElement>('button')].find(item => item.dataset.value === value);
    if (!button) return;
    const img = document.createElement('img');
    img.src = url;
    img.alt = '';
    const caption = button.querySelector('.image-picker-caption');
    button.replaceChildren(img, ...(caption ? [caption] : []));
  }

  select.addEventListener('change', refresh);
  return { element: grid, refresh, setPicture };
}
