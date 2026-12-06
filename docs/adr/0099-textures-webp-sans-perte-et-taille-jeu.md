# ADR 0099 — Textures importées en WebP sans perte, taille maximale dans le fichier pour le jeu

Date : 2026-12-06. Statut : accepté, implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel. Revient sur deux options écartées par l'ADR 0098 (recompression sans perte, réduction).

## Contexte

Les images importées sont gardées telles quelles (PNG, JPEG ou WebP, 2048 px et 8 Mio au plus, 64 au plus) et copiées dans le fichier du niveau (ADR 0096). Un PNG d'auteur est souvent mal compressé ; une image de 2048 px coûte environ 21 Mio une fois envoyée au GPU (RGBA8 + mipmaps), quatre fois une image de 1024 px, pour un gain visuel faible dans une salle low poly vue à 20 FPS sur un ancien PC.

## Mesures (corpus `tests/fixtures/images`, 11 images libres)

Encodeur `@jsquash/webp` 1.5.0 (libwebp en wasm, Apache-2.0), Node 22, machine de développement :

| Réglage sans perte | Gain sur les 9 PNG (944 814 o) | Temps total | Pire cas |
|---|---|---|---|
| method 0 / q0 | −19 % | 124 ms | |
| method 2 / q50 | −28 % | 327 ms | 580 ms/Mpx |
| method 4 / q75 (défaut) | −30 % | 595 ms | |
| **method 5 / q75** | **−35 %** | **861 ms** | 1 816 ms/Mpx |
| method 5 / q100 | −35 % | 2 041 ms | |
| method 6 / q100 | −34 % | 42 s | |

- Sans perte avec `exact` (couleur des pixels transparents gardée) : décodé identique au pixel près sur les 11 images.
- Un JPEG grossit d'environ 4× en WebP sans perte : gardé tel quel.
- Navigateur (Chromium, build de production, `tests/e2e/texture-webp.spec.ts`) : 6 PNG du corpus 651 543 → 422 114 o (−35 %), brique −55 %, affiche −61 %, icône 272 → 96 o, texte −1 % ; JPEG inchangé ; 7 images importées en 1,35 à 1,6 s. Le ralentissement CPU de Chromium (×4 : 2,8 s) ne touche pas le worker : à requalifier sur un vrai ancien PC.

## Décision

1. **À l'import d'une image dans le Lab** (`storeTexture`, donc aussi les packs de textures et les images d'un fichier de niveau) : un PNG est réencodé en **WebP sans perte** (method 5 / q75 jusqu'à 1 Mpx, method 2 / q50 au-delà), dans un **Worker** module chargé à la demande. Le WebP n'est gardé que s'il est plus petit **et** si, décodé par le même chemin que le rendu (canvas 2D), il redonne exactement les pixels du PNG. Tout échec (pas de Worker, wasm absent, délai de 60 s) garde l'original : l'optimisation ne bloque jamais un import. L'encodeur est déterministe : le même PNG donne le même identifiant de contenu.
2. **Taille maximale dans le fichier pour le jeu** : `GAME_IMAGE_MAX = 1024` px de plus grand côté. « Exporter pour le jeu » réduit une image plus grande, **proportions gardées** (`gameImageSize`), par moitiés successives puis à la taille exacte (lissage « high » du navigateur, pas d'aliasing du texte fin), puis l'écrit dans le plus petit de WebP sans perte et PNG (et JPEG qualité 0,92 si l'original était un JPEG). Son identifiant ne change pas (la salle le nomme). Le Lab garde l'original ; le fichier du niveau (« Exporter le niveau ») aussi.
3. **Lisibilité des indices** (AGENTS.md) : le message d'export nomme chaque image réduite avec ses tailles (« affiche 2048×1365 → 1024×683, lisibilité à vérifier ») et l'import prévient dès qu'une image dépasse 1024 px. Pas de compression avec perte ajoutée sur un PNG.

## Options écartées

- **AVIF, JPEG XL, WebP avec perte** : artefacts sur le texte et les contours d'un indice ; JPEG XL non lu par Chrome.
- **KTX2 / Basis** : utile au-delà de 64 Mio de textures résidentes (docs/engine/04, 17) ; encodeur lourd et perte visible. Toujours écarté tant que le budget tient.
- **method 6** : 50× plus lent pour un gain nul.
- **Réduire à l'import** : l'auteur perdrait son original ; la réduction ne vaut que pour le jeu.
- **Taille réglable par niveau** : pas de besoin mesuré ; la constante est le seul point à changer.

## Conséquences

- Dépendance `@jsquash/webp` (wasm 281 ou 346 Kio selon SIMD, 116 à 129 Kio compressés), chargée seulement par le Lab à l'import ou à l'export pour le jeu ; le Player ne la charge jamais. `vite.config.ts` : `optimizeDeps.exclude` (le wasm est trouvé par `import.meta.url`) et `worker.format: 'es'`. L'audit des imports autorise `@jsquash/webp` dans `loading`.
- **Textures déjà stockées** (complément, même date) : à l'ouverture du Lab, les PNG importés avant cette décision passent une fois, en tâche de fond, par la même règle (`optimizeStoredTextures`) ; identifiant, nom, taille et date d'import inchangés, donc aucune salle n'est touchée. Une texture retirée ou réimportée pendant l'encodage est laissée telle quelle. Chaque texture porte la marque `optimized` : jamais retentée. Le message donne le gain (« 2 texture(s) existante(s) optimisée(s) sans perte : … Kio → … Kio »).
- **Identifiant** : l'empreinte des octets que l'auteur a importés (avant WebP), pour qu'une même image réimportée soit la même texture, avant comme après cette décision.
- Prochaine étape : fichier de niveau binaire (images hors base64, +33 % aujourd'hui).
- Prochain ADR libre : 0100.
