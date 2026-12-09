import './style.css';
import { wireBootPage } from './loading/boot-page';
import { fetchGamePackage } from './loading/game-package-fetch';
import { loadFamilies, mountPlayer } from './apps/player';

/**
 * Entry of the game, at the root of the site (lots G2, G3, G10; ADR 0101 DP1, DP2, DP10): the player of the game package published
 * beside this page (`game/campaign.json` and one file per level). It reaches no module of the
 * Studio or the Lab, no migration, and nothing the author activated in a browser (kit pack,
 * imported models): `tests/architecture.test.ts` checks its static and dynamic imports.
 */
const { app, showBoot } = wireBootPage();
showBoot({ state: 'loading', text: 'Chargement de la campagne…' });
const base = new URL('game/', new URL(import.meta.env.BASE_URL, location.href));
fetchGamePackage(base, (loaded, total) => showBoot({ state: 'loading', text: `Chargement des salles… ${loaded}/${total}` }))
  // The families of mechanisms the visit uses (lot OP-1, docs/61), before its rooms are built.
  .then(async ({ manifest, rooms }) => {
    await loadFamilies(rooms);
    mountPlayer(app, { rooms, manifest: manifest.campaign }, {}, { menus: true });
    // The home screen waits for the player: the boot screen gives way to it.
    showBoot({ state: 'ready' });
  })
  .catch((error: unknown) => showBoot({ state: 'error', text: error instanceof Error ? error.message : String(error) }));
