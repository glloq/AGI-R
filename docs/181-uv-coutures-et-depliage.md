# 181 — UV de Meshs : coutures et dépliage

Demande de greg (2026-12-22, relancée le 2026-12-24) : faire les UV proprement, en gardant une option discrète d'Apparence. Décision : [ADR 0253](adr/0253-couture-lue-dans-les-uv.md).

## Ce qu'on fait

| Geste | Effet |
| --- | --- |
| Zone › « Texte » ou « Image… » | Sans UV, la zone est dépliée toute seule : l'image est entière sur chaque morceau. Rien d'autre à faire dans la plupart des cas |
| Apparence › « UV (option) » | Ouvre le damier, les coutures en rouge et la fenêtre « Dépliage » |
| « Déplier » | L'élément, ou les faces choisies, à plat et rangé dans l'image |
| Clic sur des arêtes, puis « Couper » ou « Recoller » | Le tour est remis à plat aussitôt. Maj : plusieurs arêtes ; Alt : une boucle. Avec des faces choisies : leur tour |
| Fenêtre « Dépliage » | Cliquer un morceau le choisit (aussi dans la vue 3D), glisser le déplace, son coin l'agrandit. « Tourner », « Miroir », « Toute l'image », « Ranger » |

Les projections (boîte, cylindre, plans) restent pour un motif qui se répète.

## Comment ça déplie (`src/geometry/unwrap.ts`)

1. Les arêtes de plus de 65° s'ouvrent (`SHARP_DEGREES`) : un cube donne six faces, un cylindre sa bande et deux disques. Dès qu'une couture est coupée à la main, seules celles de l'auteur comptent.
2. Un anneau s'ouvre à l'arrière. Un coin ou une pointe s'ouvre le long d'une arête.
3. Le morceau est déroulé triangle par triangle : exact pour une boîte, un cylindre, un cône. Sinon il est rapproché de ses vraies longueurs (« as rigid as possible »).
4. Trop étiré, ou replié sur lui-même, il est partagé en deux et on recommence.
5. Le haut de l'objet reste en haut de l'image. Les morceaux sont rangés à la même échelle, une image par zone, aux proportions de cette image.

Coupes et étirement sont dits dans la barre d'état et dans la fenêtre.

## Données et coût

- Aucun champ nouveau : les UV par coin existaient. Lab seulement, rien dans le jeu.
- Le modèle publié ne garde plus les UV des zones sans image : elles n'y servaient à rien. La source garde tout.
- Durées mesurées le 2026-12-24 (Node, machine de la session) : formes de la bibliothèque, 0 à 72 ms ; sphère de 768 faces, 0,6 s ; surface bosselée de 6 400 faces, 4,4 s.

## Limites

- Une fente coupée à la main qui ne détache rien et ne change pas la mise à plat n'est pas gardée au rechargement de l'asset, ni après une modification de sa forme.
- « Couper », « Recoller » et « Déplier » rangent de nouveau toute la zone : placer les morceaux à la main vient après.
- Deux morceaux posés exactement bord à bord sur leur arête commune redeviennent un seul.
- Les morceaux ne sont pas tournés pour gagner de la place : l'image reste droite.

## Tests

`tests/mesh-unwrap.test.ts`, `tests/mesh-editor-chaos.test.ts` (dépliage et coutures au hasard), `tests/e2e/meshs-uv.spec.ts`.
