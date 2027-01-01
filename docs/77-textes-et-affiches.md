# 77 — Textes, papiers et affiches posés sur les surfaces

Demande de greg (2026-12-11) : poser facilement du texte et des images sur les assets existants,
et ajouter des affichages faits pour enrichir le niveau, paramétriques et très légers. Suite de
CO-1 (affiches) et CO-2 (écrans) de docs/67.

## 1. Ce qui existe

- Un affichage est une entité `decal` (room.ts) : `content` = `text`, `symbol`, `texture`,
  `artwork` ou `document`, une face (`facing`), un cadre (`frame`), un style de texte (`textStyle` :
  sans, serif, mono, gras, alignement, taille, fond coloré).
- Pièces prêtes : marquage, affiche, tableau, photo, plan, document, affiche à titre, consigne,
  panneau, post-it, écran à texte, affiches du jeu (`poster:<nom>`).
- Un affichage sur support (`support`) est opaque et cache ce qui est derrière lui ; sans support, c'est une peinture sur sa surface.
- Les affiches illustrées sans indice (`atlasPoster`) partagent un atlas (`SharedDecals`, pages de
  16 cases de 256 px) : une texture et un matériau par page, et les fixes sont fusionnées en un
  seul dessin (`fixedPosters`). Complexe en a 51.
- **Les textes, symboles et documents n'y sont pas** : chacun a son canevas (256 ou 512 px), sa
  texture, son matériau et son dessin. C'est le premier gisement de coût.
- Pose : glisser depuis le catalogue pose l'élément sur la face sous le curseur (contour vert ou
  rouge, `placeOn`). Mais **le clic** vise un point à 62 % de la hauteur de la vue, presque
  toujours le sol : un marquage ou un document s'y couche à plat. Et **« Déplacer »** fait glisser
  un objet dans un plan horizontal : une affiche murale quitte son mur.

## 2. Principes de coût (vieux PC, Complexe à 99 dessins sur 100 dans le couloir)

1. Tout ce qui s'affiche (texte, symbole, feuille, image) est peint **une fois** dans une case de
   l'atlas commun, à la taille vue dans le monde. Un nouveau type d'affichage n'ajoute ni texture
   ni matériau.
2. Les supports (plaque épaisse, chevalet, pied de présentoir, kakemono, câbles) sont des
   géométries paramétriques de quelques dizaines de triangles, dans **un** matériau partagé à
   couleurs de sommets, fusionnées avec le décor fixe. Aucun fichier 3D, aucun octet de téléchargement.
3. Polices : celles du système (0 octet). Le rendu varie un peu d'un PC à l'autre, la lisibilité
   reste testée (règle des indices de AGENTS.md).
4. Recto-verso : deux cases d'atlas, un seul dessin.

## 3. Lots

| Lot | Contenu | Coût jeu | Schéma |
|---|---|---|---|
| **AF-1** Pose sur la surface visée | Entrée sur une tuile (un clic la met en main depuis [docs/250](250-poser-en-deux-clics.md)) : l'élément va sur la face que la caméra regarde (centre de la vue) ; un élément mural remonte l'écran jusqu'à la première paroi. « Déplacer » une affiche ou un texte la fait glisser sur les surfaces (murs, flancs des meubles, portes, dessus des bureaux), tournée vers la pièce, avec le contour vert ou rouge. | 0 (Studio) | non |
| **AF-2** Textes dans l'atlas | Textes, symboles et documents simples rejoignent l'atlas et le dessin unique des affiches fixes (un texte sans fond garde son fond transparent). Complexe : 6 plaques de porte. | négatif (moins de dessins) | non |
| **AF-3** Polices, feuille A4 et affiches à mise en page | Polices du système en plus (condensée, manuscrite) pour le texte sur fond transparent. Feuille A4 : titre + texte, 3 mises en page (note, titre centré, liste). Panneaux avec ou sans titre, 4 styles d'affiche (bandeau, encadré, alerte, info). | 0 | oui |
| **AF-4** Plaques | Plaques murales (accueil, direction, WC…) avec pictogramme et texte ; plaque de porte ; plaque en dur à poser sur un bureau (chevalet, recto-verso). Champ `support` : `plate`, `desk`. | ≈ 12 triangles par plaque | oui |
| **AF-5** Présentoir, kakemono, affiche suspendue | Présentoir A4 sur pied (pupitre à 1,2 m) texte ou image ; kakemono (enrouleur + image) ; affiche pendue au plafond par deux câbles, écrite des deux côtés. Supports `stand`, `rollup`, `hanging`. | 40 à 60 triangles | oui |
| **AF-6** Tableau | Cadre mural, avec image ou non ; sans image, un fond parmi 4 (blanc, ardoise, liège, toile) ; avec image, remplissage ajuster, remplir ou étirer. | 0 (atlas) | oui |
| **AF-7** Bibliothèque de symboles | Pictogrammes vectoriels peints dans l'atlas (sécurité, sortie, WC, accueil, danger, flèches, interdictions…), fond transparent ou plaque. | 0 | oui (liste) |
| **AF-8** Inspecteur « Affichage » | Une seule section, adaptée à chaque cas : contenu (texte, image, symbole, feuille), style, support, recto-verso. Dans l'inspecteur et l'arborescence, sans modale. Les lots précédents y ajoutent chacun leurs réglages ; AF-8 range l'ensemble. | 0 | non |

Ordre : AF-1 d'abord (tout le reste se pose avec), puis AF-2 (il libère des dessins avant d'en
ajouter), puis AF-3 à AF-7, AF-8 à la fin. Chaque lot adapte Complexe pour le tester vite et se
fusionne avec l'accord de greg.

## 4. Questions (240 à 259)

Réponses de greg (2026-12-11, 13 h 44) : **240** passe librement du mur au sol (fait dans AF-1) ;
**241** polices du système ; **242** tous les fonds listés, et un remplissage paramétrique :
adapter l'objet aux proportions de l'image, ou choisir la partie de l'image montrée sur la
surface, aussi pour habiller un asset quelconque (à voir avec les assemblages de Meshs) ;
**243** les deux plaques de bureau (chevalet recto-verso et plaque inclinée sur socle) ; **244**
les deux (recto-verso indépendants ou même contenu) ; **245** pupitre incliné sur pied fin.

Questions posées :

- **240** Déplacer une affiche murale : elle reste sur les parois verticales (murs, flancs, portes) et
  une affiche couchée reste couchée (sol, dessus de meuble, plafond). *Recommandé.* Autre choix :
  elle passe librement du mur au sol.
- **241** Polices : celles du système (0 octet, rendu un peu différent selon le PC). *Recommandé.*
  Autre choix : 2 polices embarquées (≈ 40 ko, identiques partout).
- **242** « Tableau » : un cadre mural dont le fond, sans image, est blanc, ardoise, liège ou toile,
  et qui ajuste, remplit ou étire une image. *Recommandé.* Autre lecture : les 3 ou 4 choix sont
  seulement des façons de remplir l'image.
- **243** Plaque de bureau : chevalet triangulaire lisible des deux côtés. *Recommandé.* Autre
  choix : plaque inclinée sur un petit socle, un seul côté.
- **244** Affiche suspendue : 2,0 m sous le bas par défaut, recto et verso indépendants (texte ou
  image différents). *Recommandé.* Autre choix : le même contenu des deux côtés.
- **245** Présentoir A4 : pupitre incliné de 20° à 1,2 m, sur un pied fin. *Recommandé.* Autre
  choix : cadre vertical sur pied (type chevalet de chantier).
