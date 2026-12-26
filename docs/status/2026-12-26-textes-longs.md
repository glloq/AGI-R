# Panneaux longs : des lettres lisibles (2026-12-26)

greg : « Poussez chaque pièce dans le trou qui convient. » est illisible au test des formes.

- Cause : l'image d'un texte avait 244 points sur sa longueur, quelle que soit sa hauteur. Deux lignes sur un panneau de 3,60 × 0,20 m tenaient en 14 points, moins de 6 par lettre.
- `textResolution` (`marking.ts`) : la largeur de l'image suit la hauteur des lettres (32 points visés, 1 012 au plus). `SharedDecals` range ces textes longs en bandes dans les pages communes, plusieurs par rangée. Le niveau 01 passe de 11 à 10 pages de 1 024 × 1 024.
- Même règle pour les textes indices, et pour la fenêtre de lecture.
- Niveau 01 : la consigne du test 1 passe à 2,40 × 0,32 m, au-dessus de la porte de décor.
- Vérifié : `tests/marking-strips.test.ts` (aucune image n'en recouvre une autre), captures avant et après.
