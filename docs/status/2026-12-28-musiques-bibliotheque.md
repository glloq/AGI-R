# MUSIQUE-4 : les musiques MIDI dans la Bibliothèque de Sons

Base : `f1f27e37`. docs/185, ADR 0257 (inchangé).

- Bibliothèque : deux rayons, « Sons » et « Musiques MIDI ». Le second montre les 154 `.mid` du dépôt en 20 ambiances, avec recherche et filtre.
- Musiques d'ambiance (75) et petits sons de réaction (79) dans deux parties séparées, ici et dans l'inspecteur.
- Écoute sans haut-parleur choisi ; un clic sur un titre remplit le haut-parleur choisi ou en pose un nouveau sur le plan.
- Dépôt comparé à la liste : 154 `.mid` suivis par git, 154 dans la liste. « La ronde de nuit » n'est pas un `.mid` : elle reste dans « Ajouter » → « Musique de fond ».
- Jeu : rien de plus à télécharger.

## Tests

Unitaire : `tests/music-catalogue.test.ts` refuse un `.mid` absent de la liste. Navigateur : `tests/e2e/sons-musique.spec.ts`. Suite complète par la CI.
