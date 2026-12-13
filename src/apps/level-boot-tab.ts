import { NEURAL_BOOT_EFFECTS, NEURAL_BOOT_THEMES, type NeuralBootEffect, type NeuralBootSettings } from '../content/neural-boot-settings';
import type { LevelLoading } from '../loading/browser';
import { button, el, field, hint } from './dom';

/** A colour of the boot: one of the engine's themes, or « Personnalisée » with its own `#rrggbb`. */
function colorControl(label: string, value: string | undefined, change: (next: string | undefined) => void) {
  const theme = el('select', {}, ...NEURAL_BOOT_THEMES.map(name => new Option(name, name)), new Option('Personnalisée', 'custom'));
  const custom = el('input', { type: 'color' });
  const isTheme = (text: string | undefined) => (NEURAL_BOOT_THEMES as readonly string[]).includes(text ?? 'Vert');
  theme.value = isTheme(value) ? value ?? 'Vert' : 'custom';
  custom.value = !isTheme(value) && value ? value : '#80ff20';
  custom.hidden = theme.value !== 'custom';
  const commit = () => change(theme.value === 'custom' ? custom.value : theme.value === 'Vert' ? undefined : theme.value);
  theme.onchange = () => {
    custom.hidden = theme.value !== 'custom';
    commit();
  };
  custom.onchange = commit;
  const box = el('span', { className: 'level-inline' }, theme, custom);
  box.dataset.bootColor = label;
  return field(label, box);
}

/**
 * Settings of the game's Neural Boot in the « Chargement » tab (lot NB, greg 2026-12-12): colours of
 * the light and of the ball, the ball's animation, rays of the open cube, and a full-screen preview
 * with the very engine of the game. `save` receives the settings without their defaults.
 */
export function neuralBootControls(settings: NeuralBootSettings | undefined, save: (next: NeuralBootSettings | undefined) => void, level: { title?: string; loading?: LevelLoading } = {}): Node[] {
  const current: NeuralBootSettings = { ...settings };
  const commit = (patch: Partial<NeuralBootSettings>) => {
    const next: Record<string, unknown> = { ...current, ...patch };
    for (const key of Object.keys(next)) if (next[key] === undefined) delete next[key];
    Object.assign(current, patch);
    save(Object.keys(next).length ? next as NeuralBootSettings : undefined);
  };
  const effect = el('select', {}, ...Object.entries(NEURAL_BOOT_EFFECTS).map(([id, label]) => new Option(label, id)));
  effect.value = current.effect ?? 'sparks';
  effect.dataset.field = 'boot-effect';
  effect.onchange = () => commit({ effect: effect.value === 'sparks' ? undefined : effect.value as NeuralBootEffect });
  const rays = el('input', { type: 'checkbox', checked: current.rays === true });
  rays.onchange = () => commit({ rays: rays.checked || undefined });
  const title = el('input', { maxLength: 60, value: current.title ?? '', placeholder: level.title ?? '01 // INITIALISATION' });
  title.dataset.field = 'boot-title';
  title.onchange = () => commit({ title: title.value.trim() || undefined });
  const message = el('textarea', { rows: 2, maxLength: 160, value: current.text ?? '', placeholder: 'En approchant, vous acceptez les conditions d’utilisation *' });
  message.dataset.field = 'boot-text';
  message.onchange = () => commit({ text: message.value.replace(/\s+/g, ' ').trim() || undefined });
  const preview = button('Aperçu du Neural Boot', () => void previewBoot(current, level));
  preview.dataset.bootPreview = '';
  return [
    el('h3', {}, 'Neural Boot du jeu'),
    hint('Le mini-monde que le joueur parcourt pendant le chargement de ce niveau (démarrage du jeu, passage d’une salle à l’autre, « Recommencer la salle ») : il entre dans le cube pour jouer. Le panneau Zindustries montre le message ci-dessous, puis les messages de chargement du niveau et les transmissions du jeu, un toutes les 6 secondes.'),
    field('Titre du niveau dans le boot (vide : titre de la salle)', title),
    field('Message du panneau Zindustries (160 caractères)', message),
    colorControl('Lumière du cube', current.light, light => commit({ light })),
    colorControl('Boule', current.orb, orb => commit({ orb })),
    field('Animation de la boule', effect),
    el('label', { className: 'level-inline' }, rays, 'Rayons du cube ouvert'),
    el('div', { className: 'level-inline' }, preview),
  ];
}

/**
 * Full-screen preview, in a modal of its own over the settings (top layer): the game's boot with
 * these settings. The cube opens after 3 s, as a quick level would; entering it, Échap or « Fermer
 * l'aperçu » ends the preview, and the boot is freed like in the game.
 */
async function previewBoot(settings: NeuralBootSettings, level: { title?: string; loading?: LevelLoading }) {
  const [{ mountNeuralBoot, bootConfig }, { rotateLore }] = await Promise.all([import('../loading/neural-boot'), import('../loading/neural-boot-lore')]);
  const layer = el('dialog', { className: 'level-boot-preview' });
  layer.setAttribute('aria-label', 'Aperçu du Neural Boot');
  const host = el('div', { className: 'level-boot-preview-host' });
  layer.append(host);
  document.body.append(layer);
  layer.showModal();
  const close = el('button', { type: 'button', className: 'level-boot-preview-close' }, 'Fermer l’aperçu');
  let timer = 0;
  const end = () => {
    window.clearTimeout(timer);
    lore?.stop();
    boot?.fail();
    if (layer.open) layer.close();
    layer.remove();
  };
  // Échap closes the preview only (its own modal), never the settings under it.
  layer.addEventListener('cancel', event => {
    event.preventDefault();
    end();
  });
  let lore: ReturnType<typeof rotateLore> | undefined = undefined;
  const boot = mountNeuralBoot(host, { title: 'Zindustries', ...bootConfig(settings, level.title ?? 'Aperçu') }, () => window.setTimeout(end, 0));
  if (!boot) {
    end();
    return;
  }
  // The messages turn as in the game (a quick preview shows the first ones: « Fermer » leaves it).
  lore = rotateLore(text => boot.setText(text), () => layer.isConnected, level.loading);
  close.slot = 'over';
  close.onclick = end;
  host.append(close);
  boot.step('Aperçu du Lab : rien n’est chargé', 0.5);
  timer = window.setTimeout(() => boot.ready(), 3000);
}
