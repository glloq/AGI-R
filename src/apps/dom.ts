/** Small DOM builders shared by the Lab panels (no framework: plain elements). */
export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] => {
  const node: HTMLElementTagNameMap[K] = document.createElement(tag);
  Object.assign(node, props);
  node.append(...children);
  return node;
};
export const field = (label: string, control: HTMLElement) => el('label', {}, label, control);
export const hint = (text: string) => el('p', { className: 'hint' }, text);
export const button = (label: string, click: () => void, title = '') => {
  const node = el('button', { type: 'button', title }, label);
  node.onclick = click;
  return node;
};
