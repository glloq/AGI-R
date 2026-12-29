# 2026-12-29 · Banc de mesure · l'échauffement attend que la carte soit prête

Test `loading.spec.ts` (B03, essai court) rouge sur une machine lente de la CI : 2 puis 3 images mesurées.

- **Cause** : l'échauffement durait 2 s, comptées dès l'ouverture. Sur une machine lente, la préparation des shaders fige l'image jusqu'à 25 s après la première, donc pendant la mesure.
- **Correction** (`src/apps/benchmark-runner.ts`) : la mesure commence après l'échauffement et au moins 10 images dessinées, 60 s au plus. Le test garde ses critères ; il attend seulement plus longtemps la fin.
- **Mesuré**, processeur ralenti : 2 images avant, 11 après. Machine normale : 77 et 76.
