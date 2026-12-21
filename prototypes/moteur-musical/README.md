# Moteur musical léger (prototype)

Demande de greg, 2026-12-21 : écouter ce que donnerait un moteur MIDI très léger à base de ZzFX,
**avant** de toucher au jeu. Rien ici n'est importé par le jeu, le Lab ou les tests ; ni le moteur ni
le format des niveaux ne changent.

`node prototypes/moteur-musical/build.mjs <dossier>` écrit la page d'écoute (`index.html`, `page.js`),
à servir par un serveur local, et affiche le poids du moteur seul.

| Fichier | Rôle | Irait où |
|---|---|---|
| `engine.ts` | prépare les échantillons, lance les notes, plafond de voix, écho commun | jeu, à la demande |
| `instruments.ts` | 12 instruments et 7 coups de batterie en couches ZzFX (`src/audio/zzfx.ts`) | jeu, à la demande |
| `score.ts` | partition compacte, environ 5 caractères par note | lecture : jeu ; écriture : Lab |
| `midi.ts` | lit un `.mid` (pistes, force, tempo, pédale), en garde 4 parties | Lab |
| `tune.ts` | « La ronde de nuit », morceau écrit pour l'essai (24 mesures, 1 min) | nulle part |
| `today.ts` | le même fichier par l'import actuel (32 notes, carillon), pour comparer | nulle part |

## Mesures (2026-12-22, Chromium du conteneur, morceau d'essai, style Atelier)

| Quoi | Estimé avant | Mesuré |
|---|---|---|
| Code en plus dans le jeu (gzip, sans ZzFX) | 3 à 5 ko | 3,6 ko |
| Mémoire des instruments | 1 à 2 Mo | 1,5 Mo (15 échantillons ; Console rétro 1,0 ; Salon 1,5) |
| Voix en Normal | 16 | 16 atteintes, aucune note encore tenue n'est coupée |
| Voix en Éco | 8 | 8 atteintes, 37 notes sur 598 écourtées |
| Partition | 1 à 3 ko par minute et par voix | 3,0 ko pour les 4 pistes et 1 minute |
| Préparation | non chiffrée | 0,2 s ; 0,9 s processeur ralenti 6 fois, bouts de 125 ms au plus |
| Mixage | « très peu » | 1,2 % d'un cœur (contexte hors ligne, 30 s de musique) |

Justesse vérifiée par analyse du signal : moins de 2 centièmes de demi-ton d'écart sur 8 notes. Le
ralentissement du navigateur n'agit pas sur le fil audio : le mixage sur un vieux PC n'est **pas** mesuré.

## Limites

- 1,5 Mo prend 75 % du cache audio du profil le plus bas (2 Mio, partagé avec les autres sons).
- Un morceau à 4 pistes au plus ; pas de variation de hauteur (pitch bend) ni de volume en cours de note.
- Musique non spatialisée : la page joue à plein niveau, pas depuis un haut-parleur du niveau.
