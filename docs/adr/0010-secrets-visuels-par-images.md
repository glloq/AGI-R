# ADR 0010 — Secrets visuels par images, sans trames codées

Date : 2026-11-30. Statut : accepté. Remplace la partie « moiré » et « chiffre masqué » de l’[ADR 0007](0007-projecteur-photo.md).

## Contexte

Le moiré et le « chiffre masqué » reposaient sur du code : le lecteur dessinait deux trames par programme (`paintMoire`, `paintCipher`) sur la photo, réglées par une molette. Les créateurs ne pouvaient ni changer l’image ni en fabriquer une autre. La demande : partir d’images. Le joueur photographie une image A, puis la projette sur une image B. La superposition révèle le secret, comme deux transparents empilés.

Un essai de rendu avec l’éclairage réel du moteur l’a confirmé. La lumière projetée est multipliée par la couleur de la surface. Dans une pièce sombre, la photo de A projetée sur B donne donc le produit A × B. Le secret apparaît quand les deux images sont alignées et disparaît avec un décalage d’une sous-case.

## Décision

1. **Images livrées versionnées** (`src/content/images/library.json`, version 1). Chaque image a un identifiant stable `img-…` et un PNG voisin. Une `recipe` facultative décrit sa fabrication. Les salles les référencent comme les textures importées (`tex-…`) et le schéma refuse un `img-…` inconnu. Les fichiers ne sont chargés que si une salle les affiche. Leur taille doit correspondre au manifeste.
2. **Générateur d’auteur, pas de logique runtime** : `src/content/visual-secret.ts` (police 5 × 7, partage aléatoire 2 × 2 de Naor–Shamir, trames de moiré, encodeur PNG). Ce module ne dépend de rien. Il sert au script `tools/generate-visual-secrets.mjs`, aux tests (les PNG livrés doivent égaler leur recette) et au Studio (« Secret visuel… »).
3. **Projecteur réel** : il projette la photo comme lumière additive, en tant que diapositive d’une lampe spot. L’ancien maillage superposé avec ses trames est supprimé. La capture applique une **exposition automatique** (étirement entre le 1er et le 99e centile) et règle le projecteur à **1:1** : projetée depuis la distance de prise de vue, la photo retrouve sa taille réelle.
4. **Calage géométrique, jamais par pixels** : à la capture, `photographedImages` repère par la géométrie les images marquées présentes dans le cadre, de face et non masquées. Elle note leur rectangle dans la photo. Un marquage peut déclarer `match: { image, snap }` et devient alors un écran de superposition. `snapProjection` vérifie le décalage, la taille et l’incidence, avec une hystérésis. Si la projection est assez proche, le projecteur se place dans l’axe de l’écran et n’envoie que la partie A de la photo, exactement sur B. Avec `snap: false`, l’alignement reste entièrement manuel.
5. **Écran gris** : un écran de superposition ne brille pas (pas d’émissif d’indice) et son albédo est gris. La lumière de la pièce s’y voit peu, alors que le projecteur atteint le blanc. Le secret reste lisible même dans une salle éclairée.
6. **Validation par le joueur** : il lit le secret et le saisit à un terminal. Le moteur ne lit aucun pixel.
7. **Schéma v5** : `photo-reader` perd `cipher` et `moire`. La migration explicite v4 → v5 les retire. Un lecteur photo garde sa vérification de code.

## Conséquences

Les scènes « moire » et « cipher » conservent leurs identifiants et deviennent « Moiré en deux trames » et « Secret visuel en deux images ». Elles n’ont plus de molette ni de porte ET. La vitrine gagne une station « R1 » derrière le départ. Les images générées dans le Studio restent dans le navigateur, comme les textures importées. Pour publier une salle qui les utilise, il faut les ajouter à la bibliothèque livrée. La forme du moiré se devine sur B vue de près. Le partage aléatoire est le seul à cacher réellement le secret. Le calage ne gère ni le roulis ni les écrans au sol ou au plafond. La lisibilité sur anciens PC reste à qualifier sur matériel (docs/03).
