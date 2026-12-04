# ADR 0067 — Caméra de surveillance et imprimante (schéma v29)

Date : 2026-12-04. Statut : accepté, implémenté et testé (rendu logiciel) ; non qualifié matériel. Détail : [docs/engine/29](../engine/29-surveillance-impression.md).

## Contexte

Le concepteur demande une caméra de surveillance qui détecte R-01 (champ de vision, balayage, suivi) et une imprimante qui sort un document (docs/21 § 5). La balise à viser (`facing-sensor`) lit l’orientation de R-01, pas ce qu’une caméra voit ; aucun mécanisme ne faisait apparaître un document.

## Décision

1. **Deux mécanismes génériques** dans les registres partagés (Player, Studio, Lab), aucune logique propre à une salle : `security-camera` (cône, ligne de vue, balayage, suivi, entrée d’alimentation) et `printer` (imprime au front montant un marquage existant de la salle).
2. **État minimal, temps de la simulation** : trois nombres par caméra, trois par imprimante, dans l’instantané du monde. Déterministe et rejouable ; aucune lecture de pixels.
3. **La caméra tourne par un champ `yaw`**, pas par l’angle libre des entités, réservé aux objets sans mécanisme.
4. **La feuille reste un marquage ordinaire** (texte ou document) : lecture, carnet, indices et validation des marquages s’appliquent tels quels. L’imprimante ne fait que la retenir, puis la dessine qui sort.
5. **Le champ de vision est montré** (cône translucide) par défaut : le joueur doit voir où la caméra regarde ; l’auteur peut le retirer.

## Écarté

- **Détection par rendu** (lecture de l’image d’une caméra virtuelle) : coûteux, dépendant du profil graphique, interdit par la règle « aucun pixel dans la logique ».
- **Imprimante qui crée une entité** : changerait la liste des entités en cours de partie (sauvegarde, liens, validation) ; la feuille cachée puis montrée suffit.
- **Rotation libre des mécanismes** : toucherait toutes les règles de quart de tour (boîtes, optique, prefabs tournés).

## Conséquences

- Les énigmes d’infiltration (attendre que la caméra regarde ailleurs, passer sous elle, la couper) et de document produit par la salle se construisent avec les blocs existants (bascule, minuterie, porte).
- Une caméra qui balaie redessine à chaque tick ; le coût logique mesuré est de 3,4 µs par tick pour deux caméras.
