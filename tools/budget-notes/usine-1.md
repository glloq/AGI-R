# USINE-1 : ligne de production (+2,8 ko gz au jeu)

- **Quoi** : les six mécanismes `part-*` dans le schéma et ses contrôles, leurs entrées et sorties, l'attente de signal par point de trajet, les zones sensibles aux véhicules, le lot des bandes de convoyeur (`BeltLot`).
- **Mesure** (2026-12-22, build local) : 446,6 ko gz contre 443,8 sur la base ; sous la cible de 450.
- **À la demande** : le déroulement (`runtime/part-flow.ts`), le dessin des pièces (`rendering/parts`), les modèles (lot 37), le diaporama des écrans, la carte.
- **Pourquoi pas tout** : le schéma valide chaque niveau avant de savoir ce qu'il contient ; les trajets et les zones sont lus à chaque pas.
