# ADR 0045 — Budget de lumière complet, ombre du robot dans le noir, langage lumineux par niveau, lumières fixes déduites

Date : 2026-12-02. Statut : accepté (décisions du concepteur sur l'[audit 38](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/38-audit-eclairage-ombres.md) § 9). **Rien n'est encore implémenté.** Révise le tableau de [docs/03](../03-performance.md), complète les ADR [0016](0016-ombres-par-creneaux.md), [0024](0024-lumieres-du-plan-qui-suivent-le-robot.md) et [0037](0037-chargement-selon-les-besoins-du-niveau.md).

## Contexte

L'audit 38 laissait quatre questions ouvertes :
- les spots du projecteur s'ajoutent hors du tableau de budget ;
- en éco, la lampe du robot n'a pas d'ombre, même dans le noir ;
- les témoins n'ont pas de langage commun ;
- la lumière cuite proposée (B5) pouvait être soit déclarée par l'auteur, soit déduite par le moteur.

## Décision

### 1. Les spots du projecteur comptent dans le budget

- Le tableau de docs/03 donne le **total** par profil : lumières de salle, lampe du robot, puis spots réservés au projecteur.
- Ce même total apparaît dans le panneau « Éclairage » du Studio, dans les attributs de diagnostic et dans les mesures B02 et B04.
- Le projecteur garde son plafond de docs/27 (3 projections, identique dans tous les profils). Ses spots ont des **créneaux réservés** : ils ne prennent pas ceux des lampes de salle. Sinon, une salle s'assombrirait pendant une projection, et la solution d'une énigme photo dépendrait du profil.
- La vérification du niveau avertit quand le pire cas d'un niveau (lampes à ombre, lampe du robot, projections) dépasse ce que le profil annonce.

### 2. La lampe du robot projette une ombre dans le noir, dans tous les profils

- **Salle sombre** : pas de soleil et ambiance sous 0,4, le seuil déjà utilisé par `level-checks`.
- Dans une salle sombre, la lampe du robot reçoit un créneau d'ombre **en plus** de ceux de l'auteur, même en éco (carte 512², redessinée seulement quand le robot éclairé bouge).
- L'état « sombre » est lu dans les données de la salle, au chargement et au changement de profil. Le joueur qui allume ou éteint une lampe ne le modifie pas : aucune recompilation en jeu.
- Une salle éclairée garde les règles de l'ADR 0037 : en éco, pas d'ombre pour le soleil ni pour la lampe du robot.

### 3. Le langage lumineux est proposé par défaut et réglable par niveau

Le moteur fournit un **langage par défaut**, que l'auteur peut changer ou désactiver dans le modal « Réglages du niveau », onglet **Ambiance**, section « Langage lumineux ».

- **Couleurs** :
  - cyan : R-01 ;
  - vert : validé ;
  - ambre : manipulable ;
  - rouge : défaut.
- **Motifs** :
  - fixe : état stable ;
  - clignotement lent : attend une action ;
  - clignotement rapide : erreur.
- **Veilleuses** : intensité de la veilleuse des commandes inactives.

Ces réglages sont facultatifs dans le schéma. Un niveau sans ces champs reçoit les valeurs par défaut : pas de migration de contenu, seulement un nouveau numéro de version. La couleur choisie par l'auteur pour une entité reste prioritaire. Les clignotements suivent une horloge commune et respectent l'option « animations réduites ».

### 4. Le moteur déduit quelles lumières sont fixes

L'auteur pose ses lumières comme aujourd'hui, sans nouveau champ. Le moteur classe chaque lumière d'après ses paramètres, pour garder le niveau cohérent :

| Lumière | Rendu |
|---|---|
| Spot d'indice (spot avec `shadows`) | Dynamique avec ombre, toujours (inchangé) |
| Lampe avec `shadows` | Dynamique avec ombre selon le budget : l'auteur veut voir bouger les ombres des objets mobiles |
| Lampe portée par un objet mobile | Dynamique |
| Toute autre lampe, reliée ou non à un interrupteur | **Fixe** : lumière cuite, plus sonde par pièce (B5, B6) |

- La commutation d'une lumière fixe passe par un facteur allumé/éteint dans le shader, sans recompilation.
- Les objets mobiles à portée d'une lumière fixe reçoivent sa lumière par la sonde de leur pièce, et une ombre de contact.
- La logique (capteurs, révélations) ne change pas : elle reste géométrique et ignore le classement.

## Conséquences

- Le tableau de docs/03 est révisé (spots du projecteur, ombre de la lampe du robot dans le noir).
- Lots de l'audit 38 :
  - LO-3 reçoit les réglages du modal et le schéma ;
  - C4 passe de LO-7 à LO-3, car il ne dépend pas de l'ombre planaire ;
  - LO-8 applique la classification ci-dessus.
- Le coût de l'ombre de la lampe du robot en éco reste à mesurer (B02 dans « Une seule lampe ») sur HD 4400 / HD 520. Jusque-là, non qualifié matériel.
