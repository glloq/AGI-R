# ROBOTS-7 : robots mobiles sur les rampes (+1,4 ko gz au jeu)

- **Quoi** : la ligne d'une pente (`src/content/slope-line.ts`), le trajet qui la suit (`route-clips.ts`), l'inclinaison du robot et de sa caisse (`rendering/animation/binder.ts`, `view.ts`).
- **Mesure** (2026-12-30, `npm run budget:game` après `npm run build`) : 448,9 ko gz avant (31a9eadb), 450,3 ko après (cible 450, limite 500, Neural Boot à part).
- **À la demande** : la recherche de chemin et la conduite (`couriers.ts`, `courier-lifts.ts`) ne chargent que si un robot suit ou porte ; ce que le Lab dessine reste dans le Lab (`rolling-stops.ts`).
- **Pourquoi pas tout à la demande** : les trajets sont calculés à l'ouverture de chaque niveau.
- **Piste** : charger les trajets de robots (`robotClip`) seulement dans un niveau qui en a un.
