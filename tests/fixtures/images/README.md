# Corpus d'images de test (textures importées, ADR 0094)

Images libres de droits, de taille raisonnable pour une salle low poly (64 à 512 px), choisies pour
couvrir les cas d'un niveau : affiche à lire, matériaux bruités, photos, logo transparent, texte,
pixel art. Elles servent aux tests (`tests/e2e/texture-webp.spec.ts`) et aux mesures de l'ADR 0094.

| Fichier | Taille | Contenu | Origine et licence |
|---|---|---|---|
| `affiche.png` | 512², 11 746 o | affiche plate « SAS B-12 / CODE 4719 » (cas d'un indice) | générée pour AGI-R (police DejaVu Sans, licence libre), CC0 |
| `astronaute.png` | 256², 115 680 o | portrait photo | NASA, domaine public (via scikit-image `data.astronaut`) |
| `brique.png` | 512², 203 703 o | mur de briques, teinté | CC0Textures, CC0 (via scikit-image `data.brick`) |
| `cafe.png` | 512 × 341, 325 752 o | photo d'une tasse de café | Rachel Michetti, CC0 (via scikit-image `data.coffee`) |
| `chat.jpg` | 451 × 300, JPEG q85, 27 833 o | photo d'un chat | Stefan van der Walt, CC0 (via scikit-image `data.chelsea`) |
| `fusee.jpg` | 512 × 342, JPEG q85, 25 508 o | photo d'une fusée | SpaceX, domaine public (via scikit-image `data.rocket`) |
| `gravier.png` | 256², niveaux de gris, 54 337 o | gravier | CC0Textures, CC0 (via scikit-image `data.gravel`) |
| `herbe.png` | 256², 123 254 o | herbe, teintée | CC0 (via scikit-image `data.grass`) |
| `icone.png` | 64², 272 o | pixel art | générée pour AGI-R, CC0 |
| `logo.png` | 256², RGBA, 67 366 o | logo à fond transparent | Andreas Maier, CC0 (via scikit-image `data.logo`) |
| `texte.png` | 448 × 172, niveaux de gris, 42 704 o | texte photographié | domaine public (via scikit-image `data.text`) |

Recadrées ou réduites avec Pillow ; aucune n'est livrée avec le jeu.
