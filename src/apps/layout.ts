import { layerVolume, masterVolume, MAX_VOLUME, voiceVolume, type SoundLayer } from '../audio/volume';
import { keyCap, onKeyboard } from '../core/keyboard';
import { profileRecord, storedProfile, type StoredProfile } from '../core/profile-advisor';

/** The game controls, shown in the « Aide » window of every page. */
export const controlsHelp = `<div data-robot-keys>
  <h3>Conduire et regarder</h3>
  <p><kbd>Z</kbd><kbd>Q</kbd><kbd>S</kbd><kbd>D</kbd> ou flèches : avancer, pivoter, reculer dans l’axe du robot (combinez pour braquer) · <kbd>A</kbd> : vue du robot · glisser : tourner ou incliner la vue · molette : distance · <kbd>+</kbd>/<kbd>−</kbd>, molette ou curseur en vue du robot : zoom · <kbd>Espace</kbd> : sauter (un rebord de 40 cm) ; maintenu jusqu’à 2 s, un peu plus haut (50 cm).</p>
  <h3>Forme et tête</h3>
  <p><kbd>1</kbd> compact, <kbd>2</kbd> tank, <kbd>3</kbd> humanoïde (au-dessus des touches de conduite ; clic molette : compact, puis mode d’avant) · <kbd>H</kbd>/<kbd>B</kbd> : monter, baisser la tête · <kbd>V</kbd>/<kbd>N</kbd> (de chaque côté de <kbd>B</kbd>) : tourner la tête de 5° à gauche, à droite ; elle revient droite seule après 45 s sans rien toucher · pencher la tête : boutons sous le cadran de la vue du robot.</p>
  <h3>Agir</h3>
  <p><kbd>E</kbd> : interagir ou ouvrir le panneau de l’objet (en vue du robot : photographier, ou prendre si le niveau n’a pas d’appareil photo) · clic sur un objet proche : même effet · <kbd>Tab</kbd> : cible suivante · <kbd>Échap</kbd> : refermer le panneau · <kbd>R</kbd> : sortir ou ranger les bras · <kbd>G</kbd> : saisir ou poser (bras sortis) · <kbd>R</kbd>/<kbd>T</kbd> : tourner l’objet tenu · <kbd>F</kbd> ou clic droit : lampe, maintenu : boost 8 m (10 s au plus) · <kbd>P</kbd> : projeter la photo · <kbd>Page↑</kbd>/<kbd>Page↓</kbd> : angle de projection.</p>
  <p class="hint">Les lettres sont celles de votre clavier ; pour en changer : engrenage de la vue, « Clavier ».</p></div>`;

/** Writes the letters of the player's keyboard in the help (its text is written for an AZERTY). */
function fitHelp(host: HTMLElement) {
  const caps = [...host.querySelectorAll<HTMLElement>('[data-robot-keys] kbd')].map(kbd => [kbd, kbd.textContent] as const);
  const write = () => {
    if (caps[0] && !caps[0][0].isConnected) return stop();
    for (const [kbd, key] of caps) kbd.textContent = keyCap(key);
  };
  const stop = onKeyboard(write);
  write();
}

const metricsKey = 'agi-r-show-metrics';

/** Shows or hides the performance counter (images per second, draw calls) on every page. */
export function showMetrics(on?: boolean) {
  try {
    if (on === undefined) on = localStorage.getItem(metricsKey) === 'on';
    else localStorage.setItem(metricsKey, on ? 'on' : 'off');
  } catch {
    on ??= false;
  }
  document.body.dataset.showMetrics = on ? 'on' : 'off';
  return on;
}

const keyHintsKey = 'agi-r-key-hints';

/** « Touches à l'écran » (docs/69): the PC keys in the corners of the robot view, on unless turned off. */
export function keyHintsShown(on?: boolean) {
  try {
    if (on === undefined) on = localStorage.getItem(keyHintsKey) !== 'off';
    else localStorage.setItem(keyHintsKey, on ? 'on' : 'off');
  } catch {
    on ??= true;
  }
  document.body.dataset.keyHints = on ? 'on' : 'off';
  return on;
}

const soundKey = 'agi-r-sound';

/** Sound cues of the game (on unless the player turned them off); remembered by the browser. */
export function soundEnabled(on?: boolean): boolean {
  try {
    if (on === undefined) return localStorage.getItem(soundKey) !== 'off';
    localStorage.setItem(soundKey, on ? 'on' : 'off');
  } catch {
    // Storage refused: sounds stay on, a choice lasts for this page only.
  }
  return on ?? true;
}

const typingKey = 'agi-r-terminal-typing';

/**
 * Text of the terminals written letter by letter (on unless the player turned it off; docs/50:
 * in « Réglages », no longer a button of each session). Same key as before: a choice is kept.
 */
export function terminalTyping(on?: boolean): boolean {
  try {
    if (on === undefined) return localStorage.getItem(typingKey) !== 'off';
    localStorage.setItem(typingKey, on ? 'on' : 'off');
  } catch {
    // Storage refused: the choice lasts for this page only.
  }
  return on ?? true;
}

const reducedKey = 'agi-r-reduced-motion';
let reduced: boolean | undefined;

const profileKey = 'agi-r-graphics-profile';

/**
 * The graphics profile kept by the browser (docs/engine/21): the player's own choice, or the one
 * a measure of this machine led to (forgotten after a week). Writing records a choice with its
 * source; reading answers nothing when there is none, or when storage is refused.
 */
export function graphicsProfile(choice?: StoredProfile, pixels?: number): StoredProfile | undefined {
  if (choice) {
    try { localStorage.setItem(profileKey, profileRecord(choice.profile, choice.source, Date.now(), pixels)); } catch { /* this page only */ }
    return choice;
  }
  try { return storedProfile(localStorage.getItem(profileKey), Date.now(), pixels); } catch { return undefined; }
}

const adaptiveKey = 'agi-r-adaptive-resolution';
let adaptive: boolean | undefined;

/**
 * Adaptive resolution (docs/engine/13): on a machine that does not hold the frame rate, the 3D
 * view is drawn with fewer pixels instead of fewer images. On unless the player turns it off
 * (ADR 0135: flat tones and a thick ink line have no fine detail to lose); a level may forbid it
 * (`settings.engine`).
 */
export function adaptiveResolution(on?: boolean): boolean {
  if (on !== undefined) {
    adaptive = on;
    try { localStorage.setItem(adaptiveKey, on ? 'on' : 'off'); } catch { /* this page only */ }
    return on;
  }
  if (adaptive === undefined) {
    try { adaptive = localStorage.getItem(adaptiveKey) !== 'off'; } catch { adaptive = true; }
  }
  return adaptive;
}

const comicKey = 'agi-r-comic-mode';
let comic: boolean | undefined;

/**
 * « Mode BD »: the comic look of the game, an ink outline around the objects (rendering/outline.ts)
 * and flat tones of light on them, walls and floors included (rendering/bd-tones.ts). On unless the player turns it off.
 * `?bd=0` or `?bd=1` in the address wins over the stored choice (measurements compare the same
 * room with and without it).
 */
export function comicMode(on?: boolean): boolean {
  if (on !== undefined) {
    comic = on;
    try { localStorage.setItem(comicKey, on ? 'on' : 'off'); } catch { /* this page only */ }
    return on;
  }
  if (comic === undefined) {
    let asked: string | null = null;
    try { asked = new URLSearchParams(location.search).get('bd'); } catch { /* no address */ }
    if (asked === '0' || asked === '1') comic = asked === '1';
    else try { comic = localStorage.getItem(comicKey) !== 'off'; } catch { comic = true; }
  }
  return comic;
}

/**
 * « Animations réduites » (docs/36): R-01 keeps its success and failure reactions only (no
 * waiting, sleep, vertigo or shivers). Remembered by the browser; by default, the system's
 * « reduce motion » preference.
 */
export function reducedAnimations(on?: boolean): boolean {
  if (on !== undefined) {
    reduced = on;
    try { localStorage.setItem(reducedKey, on ? 'on' : 'off'); } catch { /* this page only */ }
    return on;
  }
  if (reduced === undefined) {
    let saved: string | null = null;
    try { saved = localStorage.getItem(reducedKey); } catch { /* storage refused */ }
    reduced = saved ? saved === 'on' : typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  return reduced;
}

const labBootKey = 'agi-r-lab-robot-boot';
let labBoot: boolean | undefined;
/**
 * R-01's boot when the Lab tests a level (greg, q. 613): on by default, off in « Réglages du Lab »
 * for quick tries. The game and the player page always play it.
 */
export function labRobotBoot(on?: boolean): boolean {
  if (on !== undefined) {
    labBoot = on;
    try { localStorage.setItem(labBootKey, on ? 'on' : 'off'); } catch { /* this page only */ }
    return on;
  }
  if (labBoot === undefined) {
    let saved: string | null = null;
    try { saved = localStorage.getItem(labBootKey); } catch { /* storage refused */ }
    labBoot = saved !== 'off';
  }
  return labBoot;
}

/** The graphics profile choice of « Réglages »: the same three lines in the Player and the Lab. */
export const profileField = `<label>Profil <select data-profile>
          <option value="normal">Normal · 20 FPS (même image que Qualité)</option>
          <option value="eco">Économique · 20 FPS</option>
          <option value="fluid">Qualité · 30 FPS</option>
        </select></label>`;

/** The player's own preferences (kept by the browser), in the order « Réglages » shows them. */
const PREFERENCES = [
  { data: 'show-metrics', label: 'Afficher les mesures (images par seconde, appels de rendu)', value: showMetrics },
  { data: 'key-hints', label: 'Touches à l’écran en vue robot (commandes du clavier dans les coins)', value: keyHintsShown },
  { data: 'sound', label: 'Sons (commandes, portes, plaques, réponses)', value: soundEnabled },
  { data: 'terminal-typing', label: 'Texte des terminaux lettre par lettre (un clic ou Espace l’affiche d’un coup)', value: terminalTyping },
  { data: 'reduced-motion', label: 'Animations réduites (le robot ne s’ennuie pas, ne dort pas, n’a pas le vertige)', value: reducedAnimations },
  { data: 'comic-mode', label: 'Mode BD (contour noir et aplats de lumière)', value: comicMode },
  { data: 'adaptive-resolution', label: 'Résolution adaptative (sur une machine lente : moins de netteté plutôt que moins d’images)', value: adaptiveResolution },
] as const;

/** Their check boxes, for the « Réglages » dialog of the Player and of the Lab. */
const volumeField = (data: string, label: string) =>
  `<label>${label} <input type="range" data-${data} min="0" max="${MAX_VOLUME * 100}" step="10"> <output data-${data}-value></output></label>`;

/** The volumes under the overall one (TEST-1): the AIs' voices, then each kind of sounds. */
const LAYERS: readonly (readonly [SoundLayer, string])[] = [
  ['music', 'Musique'], ['effects', 'Effets'], ['shocks', 'Chocs'], ['ambience', 'Ambiances'],
  ['robot', 'Moteurs de R-01'], ['rolling', 'Roulement'],
];
/** Every volume slider, for « Réglages » and for the test panel of the Lab. */
export const volumeFields = `${volumeField('volume', 'Volume général')}
        ${volumeField('voice-volume', 'Voix des IA')}
        ${LAYERS.map(([layer, label]) => volumeField(`${layer}-volume`, label)).join('\n        ')}`;

export const preferenceFields = `${volumeFields}
        ` + PREFERENCES.map(({ data, label }) => `<label class="inline"><input type="checkbox" data-${data}> ${label}</label>`).join('\n        ');

/** The preferences of a page and the letters of its help: once per page. */
export function wirePreferences(host: HTMLElement) {
  fitHelp(host);
  readPreferences(host);
}

/** Shows each preference as it is kept and keeps what the player changes; again when another panel may have changed one. */
export function readPreferences(host: HTMLElement) {
  for (const { data, value } of PREFERENCES) {
    const box = host.querySelector<HTMLInputElement>(`[data-${data}]`)!;
    box.checked = value();
    box.onchange = () => value(box.checked);
  }
  wireVolumes(host);
}

/** Shows every volume as it is kept, and keeps what is changed (VOIX-3: the AIs' voices on their own). */
export function wireVolumes(host: HTMLElement) {
  wireVolume(host, 'volume', masterVolume);
  wireVolume(host, 'voice-volume', voiceVolume);
  for (const [layer] of LAYERS) wireVolume(host, `${layer}-volume`, set => layerVolume(layer, set));
}

/** A volume slider of « Réglages » (`data-<name>`, its value in `data-<name>-value`), kept as it moves. */
function wireVolume(host: HTMLElement, name: string, keep: (set?: number) => number) {
  const volume = host.querySelector<HTMLInputElement>(`[data-${name}]`);
  const shown = host.querySelector<HTMLOutputElement>(`[data-${name}-value]`);
  if (!volume) return;
  const show = () => { if (shown) shown.textContent = `${volume.value} %`; };
  volume.value = String(Math.round(keep() * 100));
  show();
  volume.oninput = () => { keep(Number(volume.value) / 100); show(); };
}

/**
 * Page of a playable view (Player, room test, benchmark): one bar with the title and the
 * buttons, the game view below over the whole height. Controls are in « Aide », the graphics
 * profile and the performance counter in « Réglages ». `actions` go into the bar, `controls`
 * under the view.
 */
export function layout(host: HTMLElement, title: string, mode: string, controls = '', actions = '') {
  return page(host, title, mode, controls, `<div class="game-actions">${actions}
          <button type="button" data-open-help>Aide</button>
          <button type="button" data-open-settings>Réglages</button>
        </div>`);
}

/**
 * Page of a level being played (the game, its export, the player pages): the game view alone, over
 * the whole window, with no button around it (greg, 2026-12-27). The title and the state of the play
 * (`info`) stay for screen readers; what a player needs is in the gear of the view. `controls` lie
 * over the view.
 */
export function playLayout(host: HTMLElement, title: string, mode: string, controls = '', info = '') {
  const stage = page(host, title, mode, controls, info);
  stage.parentElement!.classList.add('game-shell--bare');
  return stage;
}

/** « Autres réglages » of the gear: the page's « Réglages » window (volume, look, measures). */
export const openPlaySettings = (host: HTMLElement) => host.querySelector<HTMLDialogElement>('[data-settings]')!.showModal();

function page(host: HTMLElement, title: string, mode: string, controls: string, bar: string) {
  host.innerHTML = `
    <section class="workspace game-shell">
      <div class="toolbar game-bar">
        <div class="studio-title"><p class="mode"></p><h1></h1></div>
        ${bar}
      </div>
      <dialog class="studio-modal" data-help aria-label="Aide">
        <h2>Aide</h2>
        ${controlsHelp}
        <form method="dialog"><button data-close>Fermer</button></form>
      </dialog>
      <dialog class="studio-modal" data-settings aria-label="Réglages">
        <h2>Réglages</h2>
        ${profileField}
        ${preferenceFields}
        <form method="dialog"><button data-close>Fermer</button></form>
      </dialog>
      <div class="stage">
        <span class="robot-aim" aria-hidden="true">+</span>
        <output data-hud>Initialisation WebGL 2…</output>
        <output data-status role="status"></output>
      </div>
      ${controls}
    </section>`;
  host.querySelector('h1')!.textContent = title;
  host.querySelector('.mode')!.textContent = mode;
  for (const [button, dialog] of [['[data-open-help]', '[data-help]'], ['[data-open-settings]', '[data-settings]']] as const) {
    const opener = host.querySelector<HTMLButtonElement>(button);
    if (opener) opener.onclick = () => host.querySelector<HTMLDialogElement>(dialog)!.showModal();
  }
  wirePreferences(host);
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

/** Scenes in labelled groups (`<optgroup>`), in the order given. */
export function fillGroupedOptions(select: HTMLSelectElement, groups: readonly { label: string; scenes: readonly { key: string; label: string }[] }[]) {
  for (const group of groups) {
    const element = document.createElement('optgroup');
    element.label = group.label;
    for (const { key, label } of group.scenes) element.append(new Option(label, key));
    select.append(element);
  }
}

/**
 * Makes sure the select can show `key`: a scene opened by its link but not offered in the list is
 * added, alone, under « Ouverte par lien », so the select never shows another scene than the one running.
 */
export function ensureSceneOption(select: HTMLSelectElement, scene: { key: string; label: string } | undefined) {
  if (!scene || [...select.options].some(option => option.value === scene.key)) return;
  let group = select.querySelector<HTMLOptGroupElement>('optgroup[data-linked]');
  if (!group) {
    group = document.createElement('optgroup');
    group.label = 'Ouverte par lien';
    group.dataset.linked = '';
    select.append(group);
  }
  group.append(new Option(scene.label, scene.key));
}
