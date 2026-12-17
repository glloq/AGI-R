# Ateliers qui ne s'ouvrent plus (bug, 2026-12-17)

**Signalé par greg (Firefox)** : par moments, dans le Lab, seuls « Construire » et « Automatiser »
s'ouvrent ; Animer, ZIA, Meshs et Sons ne répondent plus.

## Cause

Les ateliers se chargent au premier clic, depuis des fichiers du build nommés par leur contenu
(`assets/…-<hash>.js`). Chaque publication du site (une fusion sur main, ou un aperçu de branche, qui
republie tout le site) remplace ces fichiers. Un Lab resté ouvert pendant une publication ne peut
donc plus charger un atelier qu'il n'a pas encore ouvert : l'import échoue (404). Les ateliers déjà
ouverts dans la page (ici Automatiser) et Construire (dans le module d'édition, déjà chargé)
continuent de marcher. En plus, l'échec était gardé (`animationLoading ??= import(…)`) : le bouton ne
répondait plus jamais, sans aucun message, même une fois le fichier revenu.

## Correction

- `src/apps/lab-outdated.ts` : `lazyPart` charge un atelier une fois, mais oublie un chargement raté
  (le clic suivant réessaie). Un module du build disparu (messages de Chrome, Firefox, Safari, et
  préchargement CSS de Vite) affiche un avis en haut de la vue : « Une nouvelle version du Lab a été
  publiée… » avec **Recharger** (le brouillon de la salle est écrit avant, il revient par
  « Charger ») et **×**. Une autre erreur reste levée, sans être gardée.
- `src/apps/lab-editing.ts` : Réglages niveau, Animer, Automatiser, ZIA, Meshs et Sons passent par
  `lazyPart`. `src/apps/lab.ts` : même oubli pour le module d'édition (`ensureEditing`), et l'avis.
- Aucun changement de schéma, rien dans src/audio, ni dans Automatiser ou ZIA eux-mêmes.

## À tester en direct

Ouvrir le Lab, laisser l'onglet ouvert pendant une fusion sur main (quelques minutes après la
publication), puis cliquer un atelier pas encore ouvert : l'avis apparaît ; « Recharger » rouvre le
Lab, la salle en cours est proposée dans « Charger ».

## Tests

- `tests/lab-outdated.test.ts` (unitaire) : reconnaissance des messages, nouvel essai, erreur autre.
- `tests/e2e/lab-version-publiee.spec.ts` : scripts coupés (404) après l'ouverture de l'éditeur →
  Animer montre l'avis et reste fermé ; scripts rendus → le même bouton ouvre Animer, puis
  Automatiser. Ciblé, vert en local.
- `tests/e2e/lab-ateliers-bar.spec.ts` lancé en local : 3-4 échecs au démarrage de `?page=sandbox`,
  identiques sur main sans ce changement (lenteur du conteneur) ; la CI tranche.
- `tsc --noEmit` et ESLint sur les fichiers touchés : propres.
