export function layout(host: HTMLElement, title: string, mode: string, controls = '') {
  host.innerHTML = `
    <section class="workspace">
      <div class="toolbar">
        <div><p class="mode"></p><h1></h1></div>
        <label>Profil <select data-profile>
          <option value="normal">Normal · 20 FPS</option>
          <option value="eco">Économique · 20 FPS</option>
          <option value="fluid">Fluidité · 30 FPS</option>
        </select></label>
      </div>
      <div class="stage">
        <output data-hud>Initialisation WebGL 2…</output>
        <output data-status role="status"></output>
      </div>
      <p class="controls"><kbd>ZQSD</kbd> <kbd>WASD</kbd> ou flèches · Glisser pour orienter la caméra · <kbd>E</kbd> Interagir · <kbd>B</kbd> Jumelles · <kbd>F</kbd> Lampe</p>
      ${controls}
    </section>`;
  host.querySelector('h1')!.textContent = title;
  host.querySelector('.mode')!.textContent = mode;
  return host.querySelector<HTMLElement>('.stage')!;
}

export function download(name: string, content: BlobPart, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function fillSceneOptions(select: HTMLSelectElement, scenes: readonly { key: string; label: string }[]) {
  for (const { key, label } of scenes) select.add(new Option(label, key));
}
