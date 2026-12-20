# 0202 — Ascenseur fermé : portes et voyants pilotés par la cabine, parois portées par la plateforme

Décision du 20 décembre 2026 (docs/130, lot ASC-1, demande de greg).

Les portes palières et les voyants d'un ascenseur sont listés par arrêt dans le champ optionnel
`landings` du mécanisme `elevator`. Le monde écrit leur état (cabine à l'arrêt à cet étage, non
appelée) comme une sortie, ce qui prend le pas sur leur entrée sans câblage ni nouveau type de
mécanisme. La cabine attend que ses portes soient fermées depuis `DOORS_CLOSE` avant de partir.
Les parois de la cabine sont des objets dont le `parent` est la plateforme : le monde et la vue
les déplacent avec son décalage (`liftRiders`).

Écarté : un nouveau mécanisme « détecteur de cabine » (type de plus dans tout le Lab pour un seul
usage) ; des liens générés depuis l'ascenseur (une sortie par étage n'existe pas, il n'en a qu'une) ;
des parois en ascenseurs jumeaux (états à synchroniser, appels perdus).

Revenir en arrière : sans `landings`, un ascenseur se comporte comme avant ; retirer l'appel à
`cabin` dans `floor-plan-lifts.ts` rend la plaque seule.
