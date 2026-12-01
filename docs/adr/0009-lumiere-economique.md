# ADR 0009 — Lumière et ombres économes

Date : 2026-11-30. Statut : accepté.

## Contexte

Les anciens PC (GPU intégré, 20 FPS) ne peuvent pas multiplier les cartes d’ombre ni les lumières dynamiques. Les salles fermées n’avaient souvent aucune ombre : les objets semblaient flotter. Les créateurs demandent de régler facilement l’ambiance et les reflets.

## Décision

1. **Ombres de contact** pour tout objet posé et pour le robot : des quads texturés (dégradé 64², partagé) fusionnés en un seul maillage par salle, sans écriture de profondeur ni lumière. Calcul pur depuis les données (`contactPatches`), testé sans WebGL.
2. **Une seule lumière principale** avec carte d’ombre couvrant la salle, rendue à la demande (`shadowMap.autoUpdate = false`) ; ses paramètres (intensité, couleur, direction) sont des données de salle.
3. **Ambiance hémisphérique** (ciel/sol) réglable plutôt que des lumières de remplissage.
4. **Reflets** par une carte d’environnement générée une fois, seulement si la salle les demande (`lighting.reflections > 0`) ; métal et rugosité par face.
5. Réglages appliqués en place dans le Studio (pas de reconstruction de la vue).

## Conséquences

Deux appels de rendu en plus, aucune recompilation pendant le jeu. Les ombres de contact des objets mobiles (portes, blocs poussés, ascenseurs, coulisses) ont été ajoutées le 2026-12-01 : un patch par objet, déplacé à chaque image et qui s’efface quand l’objet monte. Les reflets doux sont activés par défaut en profil Fluidité seulement (mesure : trop coûteux en rendu logiciel au profil normal), avec un fini par asset du kit (métal, brillant, peinture, mat) et un tone mapping neutre. Le coût réel sur matériel cible reste à mesurer (protocole docs/03).
