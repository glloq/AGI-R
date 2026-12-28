# 29 — Caméra de surveillance et imprimante

Date : 2026-12-04. Décision : [ADR 0067](../adr/0067-camera-imprimante.md). Contrats en vigueur que ce document précise : [03 Performance](../03-performance.md), [10 Mécanismes](../10-mecanismes.md). Modèles, prefabs et scène : lot 25 de [docs/38](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/38-nouveaux-assets-decor.md).

**État : implémenté et testé (rendu logiciel). Non qualifié sur matériel.**

## 1. Ce qui change (schéma v28 → v29)

Deux mécanismes nouveaux. Une salle v28 migre en v29 sans autre changement que sa version.

### Caméra de surveillance (`security-camera`)

| Champ | Valeurs | Effet |
|---|---|---|
| `range` | 0,5 à 20 m, 4 par défaut | Portée du regard |
| `halfAngle` | 0,05 à 1,2 rad, 0,35 par défaut | Demi-angle du cône de vision |
| `yaw` | −1,6 à 1,6 rad, 0 par défaut | Milieu du balayage, depuis l’avant de l’entité (vers +x quand l’avant est +z) |
| `pitch` | 0 à 1,4 rad, 0,5 par défaut | Inclinaison vers le bas |
| `sweep` | 0 à 3 rad, 0,8 par défaut | Balayage de part et d’autre du milieu ; 0 : fixe |
| `period` | 1 à 120 s, 8 par défaut | Durée d’un aller-retour complet |
| `track` | oui par défaut | Suit R-01 tant qu’elle le voit, dans les bornes du balayage |
| `cone` | oui par défaut | Dessine son champ de vision (cône rouge translucide) |

Entrée `in` (facultative) : alimentée ; éteinte, elle ne voit rien et sa tête s’arrête. Sortie : R-01 est vu.

### Imprimante (`printer`)

| Champ | Valeurs | Effet |
|---|---|---|
| `sheet` | identifiant | La feuille : un marquage (`decal`) toujours visible de la salle, texte ou document |
| `seconds` | 0,5 à 30 s, 3 par défaut | Durée de l’impression |

Entrée `in` : au front montant, la page démarre ; une imprimante n’imprime qu’une fois. Sortie : la feuille est sortie. La feuille reste cachée (sortie du marquage fausse, ni dessinée ni lisible) jusqu’à la fin de l’impression.

## 2. Règles

1. **La caméra regarde après que R-01 a bougé**, à chaque tick : R-01 est vu si son centre (mi-hauteur) ou son œil est dans le cône, à portée, et qu’aucun solide ne coupe la ligne (le même lancer de rayon que la balise à viser). La lentille est le centre de l’entité caméra.
2. **La tête tourne à vitesse constante**, sur le temps de la simulation : quatre balayages par période (du milieu à un bout, retour, à l’autre bout, retour). Avec `track`, une caméra qui voyait R-01 au tick précédent tourne vers lui (lacet et tangage, 1,2 rad/s au plus), sans sortir de ses bornes ; quand elle le perd, elle reprend son balayage d’où elle est et revient à son inclinaison.
3. **Trois nombres d’état par caméra** (lacet relatif, tangage, sens du balayage), trois par imprimante (dernière entrée, secondes imprimées, imprimée) : sauvegardés et restaurés avec le monde, rejouables.
4. **La vue tourne la tête autour de son centre** (lacet puis tangage) et pose le cône sur elle. Le cône est un maillage ouvert de 16 segments, sans écriture de profondeur ni ombre : murs et sol le coupent là où ils sont. Il fonce quand la caméra voit R-01, disparaît quand elle est éteinte.
5. **La feuille est dessinée qui sort** pendant l’impression : de l’intérieur de l’imprimante, à la hauteur de sa fente, par la face de la fente jusqu’à être entièrement dehors (les trois quarts du temps), puis jusqu’à sa place. Seule la vue la montre en route ; pour la logique elle n’existe qu’une fois sortie.
6. **Une seule imprimante par feuille**, et la feuille doit être un marquage toujours visible : la validation refuse le reste. Insérer un prefab ou retirer un élément suit la référence `sheet` comme celle d’un socle.

## 3. Modèle et convention d’auteur

- La tête de caméra (`security-camera`) est modélisée seule, centrée, lentille sur +z ; son support (`camera-bracket`) est un modèle à part dont le montant s’arrête juste sous ce centre. Une caméra tourne par quarts de tour comme tout mécanisme ; `yaw` donne l’angle fin.
- L’imprimante du kit (`printer`) déclare sa fente (`slot` dans `content/asset-kit.ts` : hauteur et face avant en fractions de la boîte) ; la feuille sort là, au-dessus du bac. Sans `slot` (autre modèle ou pas de modèle), elle sort au centre de la face avant.
- Prefabs : `camera-corridor` (caméra qui balaie, alarme), `camera-breaker` (caméra fixe coupée au disjoncteur), `printer-code` (code imprimé d’un digicode). L’alarme reste au moins cinq secondes et jusqu’à ce que la caméra ne voie plus R-01 : aucun tick où la porte s’ouvre sous son regard.

## 4. Mesures

- Deux caméras de la scène « Surveillance et impression », ligne de vue comprise : 3,4 µs par tick de simulation (médiane de 7 séries de 20 000 ticks, Node 22, sans rendu ; 9,5 µs avec, 6,1 µs sans).
- Coût de rendu du cône non mesuré sur matériel. Une caméra qui balaie redemande une image à chaque tick (comme une porte en mouvement), dans la limite de 20 images par seconde.

## 5. Limites

- La caméra voit deux points de R-01, pas sa silhouette : un solide qui cache son centre et son œil le cache entièrement.
- Le cône traverse les objets non solides et ne s’arrête pas au premier solide pour le dessin (seule la profondeur le coupe).
- La tête qui tourne ne remet pas les ombres à jour (petite pièce) : son ombre peut rester d’une position.
- Une imprimante imprime une seule feuille, une seule fois ; pas de bourrage ni de réimpression.
- La feuille au sol se lit avec E (lecture et carnet) ; vue de loin, son texte est petit.
