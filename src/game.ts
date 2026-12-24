import './loading/preview-storage';
import './loading/build-stamp';
import './loading/embedded';
import { bootConfig, mountNeuralBoot, type NeuralBoot, type NeuralBootConfig } from './loading/neural-boot';
import { fingerDriven } from './loading/phone';
import type { FetchedFile } from './loading/game-package-fetch';

/**
 * Entry of the game, at the root of the site (lots G2, G3, G10; ADR 0101 DP1, DP2, DP10). Lot NB
 * (docs/neural-boot-v77-integration.md): this module is only the Neural Boot, the mini-world the
 * player moves in while the game loads; the player of the game package and Three.js come after its
 * first frame, through `import('./game-runtime')`. Neither reaches a module of the Studio or the
 * Lab, a migration, or anything the author activated in a browser: `tests/architecture.test.ts`
 * checks the static and dynamic imports.
 *
 * `?boot=classique` keeps the former boot screen (the time to qualify the Neural Boot, § 6 P5), as
 * does a browser without a 2D canvas.
 */
const base = new URL('game/', new URL(import.meta.env.BASE_URL, location.href));
// The manifest is small and needed first: requested at once, read again by the runtime.
const manifest: Promise<FetchedFile> = fetch(new URL('campaign.json', base))
  .then(async response => ({ ok: response.ok, status: response.status, bytes: response.ok ? new Uint8Array(await response.arrayBuffer()) : new Uint8Array() }));
manifest.catch(() => undefined);

/**
 * The author's settings of the boot (« Réglages du niveau », Chargement), copied into the manifest
 * (lot NB). The boot waits for them a moment only: a slow server shows it in its default colours.
 */
async function bootSettings(): Promise<NeuralBootConfig> {
  const file = await Promise.race([manifest, new Promise<undefined>(resolve => setTimeout(resolve, 300))]).catch(() => undefined);
  if (!file?.ok) return {};
  try {
    // Checked by the engine itself; the runtime validates the manifest. The room's title comes later.
    return bootConfig((JSON.parse(new TextDecoder().decode(file.bytes)) as { boot?: unknown }).boot);
  } catch {
    return {};
  }
}

const host = document.querySelector<HTMLElement>('#neural-boot');
const classic = new URLSearchParams(location.search).get('boot') === 'classique';
let boot: NeuralBoot | undefined;
// The runtime takes the view when the player enters the cube (set once it is loaded).
let handOver = () => {};

/** The engine could not be loaded (network, old browser): the classic screen says so, with « Réessayer ». */
function failed(error: unknown) {
  boot?.fail();
  const screen = document.querySelector<HTMLElement>('#boot')!;
  const message = screen.querySelector<HTMLElement>('[data-boot-message]')!;
  screen.hidden = false;
  message.setAttribute('role', 'alert');
  message.textContent = error instanceof Error ? error.message : String(error);
  const retry = screen.querySelector<HTMLButtonElement>('[data-boot-retry]')!;
  retry.hidden = false;
  retry.onclick = () => location.reload();
}

async function start() {
  // A phone is offered the full screen, lying down, before anything else (docs/142); the engine
  // downloads while the player answers.
  if (fingerDriven()) {
    const asked = import('./loading/turn-invite').then(module => module.inviteToTurn({ welcome: true })).catch(() => undefined);
    void import('./game-runtime').catch(() => undefined);
    await asked;
  }
  if (host && !classic) boot = mountNeuralBoot(host, { title: 'Zindustries', ...await bootSettings() }, () => handOver(), { pace: true });
  if (!boot) {
    host?.remove();
    document.querySelector<HTMLElement>('#boot')!.hidden = false;
  }
  // After the boot's first frame is on screen: the engine's download and parse never hide it.
  await new Promise<void>(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));
  boot?.step('Chargement du moteur AGI-R', 0.05);
  const runtime = await import('./game-runtime');
  await runtime.startGame({ base, manifest, boot, onHandOver: take => { handOver = take; } });
}
start().catch(failed);
