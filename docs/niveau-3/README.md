# Niveau 03 · Relève de nuit · V13

Dans le Lab, choisir **Charger → Cartes d’exemple → Niveau 03 · Relève de nuit**. Pour jouer en local, lancer `npm run dev` puis ouvrir `/studio/?page=jouer&scene=niveau-3` sur le serveur Vite. La carte fonctionne indépendamment de la campagne.

Le [JSON V13](../../src/content/maps/niveau-3.json) est la source de référence. Le catalogue le charge à la demande et le valide avec le schéma commun. Le [dossier de conception](https://docs.google.com/document/d/1tTuhQXSE3jj3d4sB1QxNNiddBbO0jDHpJqavs4XnVgw/edit) décrit la progression aux sections 17 à 20.

![Plan des cinq pièces, trois conduits et tracés au sol](plan.png)

## Parcours de contrôle

1. Sortir de la capsule parmi les trois boîtes ouvertes et la réserve fermée. Suivre le bleu jusqu’au transformateur. Vérifier les balises de secours et les lampes de bureau.
2. Suivre les tirets orange, activer T et appeler CLERK. Rejoindre la fiche à gauche de C1. Ramasser la disquette, cadrer H03, prendre la photo puis la mémoriser.
3. Traverser C1. Projeter la photo sur le lecteur central. La disquette permet de récupérer H03 même après une nouvelle prise. Le lecteur accepte aussi la dernière photo si elle contient toujours H03.
4. Mettre les deux commandes sur OFF. Enclencher Q2 à droite puis Q1 à gauche. En cas d’erreur revenir à 0 / 0. Une fois la porte ouverte, suivre le vert et relancer les serveurs.
5. Suivre le rouge par C2. À la fenêtre du milieu, à 2 m du sol, regarder vers le transformateur en mode compact, environ 8° vers le bas. Vérifier l’alignement de VUE et le décalage aux deux fenêtres voisines.
6. Revenir vers CLERK. La voie blanche mène au convoyeur C3 qui déclenche une seule sortie et donne un indice. Le jeu ne demande pas le mot.

![Fiche H03 avant C1 et lecteur entre Q1 et Q2](photo-h03.jpg)

## Maintenance de la carte

Les trois fenêtres latérales sont découpées dans les entités de la coque de C2. Après une reconstruction du plan, vérifier les ouvertures et les fragments lumineux. Le prototype emploie des messages ZIA fixes, un sélecteur T local et un convoyeur fini. La traversée d’observation reste facultative.

Le test de parcours est dans [tests/niveau-3.test.ts](../../tests/niveau-3.test.ts). Il conduit R-01, vérifie les quatre groupes lumineux, écrase le dernier cliché, projette la mémoire et essaie les deux ordres des commandes. Le [test navigateur](../../tests/e2e/niveau-3.spec.ts) ouvre la scène autonome.
