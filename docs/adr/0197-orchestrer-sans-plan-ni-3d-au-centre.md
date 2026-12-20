# 0197 — Orchestrer : le graphe au centre, la 3D dans l'inspecteur, bandes par pièce

Décision du 20 décembre 2026 (docs/125, lots ORCH-1 à ORCH-4, demande de greg).

En édition, le centre d'Orchestrer est toujours le graphe. Le plan 2D d'Orchestrer (PV-1, PV-2,
ADR des lots PV) est retiré, ainsi que le bouton « Vue 3D » et la flèche qui repliait le panneau :
la vue 3D ne vit plus que dans l'inspecteur (« Agrandir la vue 3D » la grandit sur place). Le plan
reste dans Construire et dans les Réglages du niveau.

Le graphe est rangé en colonnes nommées et en bandes par pièce du plan (`planRoomGroups`), comme
l'arborescence et le plan rangent le niveau. La couleur d'un nœud dit l'onglet qui l'écrit, ses
pastilles ↗ ouvrent les autres onglets qu'il touche ; ce calcul est pur (`content/logic-links.ts`),
rien n'est stocké dans le niveau.

Écarté : garder le plan 2D en option (greg veut une seule vue au centre) ; ranger par énigme
(les énigmes croisent les pièces et existent déjà dans « Câblage ») ; replier d'office les bandes
sans lien avec la sélection (on perdait la vue d'ensemble que greg veut garder).

Revenir en arrière : le plan d'Orchestrer est dans l'historique (PR 193, 202) ; `drawLogicGraph`
garde la même signature, les bandes sont un argument facultatif.
