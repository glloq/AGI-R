# GRAPHISME-10 à 15 : effets côté joueur (+1,6 ko gz)

- Quoi : air des grilles, flaques, éclat des objets utiles, filet sous les portes, parasites des IA, fondu entre niveaux.
- Combien : 449,4 ko gz contre 447,8.
- À la demande : l'air, les flaques, le filet et les parasites (rangées de `visuals.ts`). Restent au démarrage les appels dans `view.ts`, l'éclat (`glint.ts`, utile à presque tous les niveaux) et le fondu (`place-fade.ts`, attendu au moment de sortir).
- Sous la cible de 450 ko.
