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
        <span class="robot-aim" aria-hidden="true">+</span>
        <output data-hud>Initialisation WebGL 2…</output>
        <output data-status role="status"></output>
      </div>
      <p class="controls"><kbd>ZQSD</kbd> ou flèches · <kbd>A</kbd> Vue du robot · Glisser pour tourner ou incliner la vue · Molette pour l’éloigner · <kbd>+</kbd>/<kbd>−</kbd> Zoom · <kbd>E</kbd> Interagir ou photographier · <kbd>P</kbd> Projeter · <kbd>G</kbd> Saisir ou poser · <kbd>R</kbd>/<kbd>T</kbd> Tourner le miroir tenu</p>
      <p class="controls">Dans les deux vues, <kbd>Q</kbd>/<kbd>D</kbd> pivotent et <kbd>Z</kbd>/<kbd>S</kbd> avancent ou reculent dans l’axe du robot. Combinez les touches pour braquer en roulant.</p>
      <p class="controls"><kbd>&amp;</kbd>/<kbd>é</kbd> Monter/descendre la tête · <kbd>&quot;</kbd>/<kbd>'</kbd> Rotation de la tête · <kbd>B</kbd> Jumelles · <kbd>F</kbd> Lampe · <kbd>N</kbd> Carnet</p>
      <p class="controls">Touches lues par position : sur QWERTY, <kbd>WASD</kbd> conduit, <kbd>Q</kbd> change de vue et <kbd>1</kbd>–<kbd>4</kbd> règlent la tête.</p>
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
