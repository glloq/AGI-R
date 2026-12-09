# Optimisation du jeu, du moteur et du rendu : étude courte et lots OP / GR

Date : 2026-12-09. Demande de greg : passes d'optimisation côté joueur, côté moteur, et améliorations graphiques du jeu, sans perdre la liberté de création du Lab.

## 1. Où on en est (mesuré le 2026-12-09, `main` 23915de)

`npm run build` puis `node tools/bundle-budget.mjs` (gzip 9) :

| Mesure | Valeur |
|---|---|
| JavaScript initial du jeu | **411,8 ko** gz, 33 fichiers, plafond 412 ko (marge 0,2 ko), objectif DP8 350 ko |
| Three.js | 142,5 ko (le plus gros morceau, partagé avec le Studio) |
| `session` (vue, session, humeurs, photo, HUD) | 63,3 ko |
| `terminal-engine` (moteur des terminaux, réactions, zod) | 48,9 ko |
| `build` (schéma des salles, kit, surfaces) | 39,7 ko |
| `world` (logique, optique, photo) | 37,4 ko |

Répartition par module (taille rendue avant compression, outil `generateBundle` local) : `kit/assets.ts` 120 k, `runtime/world.ts` 101 k, `rendering/view.ts` 57 k, `apps/session.ts` 57 k, **`runtime/terminal-engine.ts` 52 k**, `content/asset-kit.ts` 48 k, `content/room.ts` 47 k, `content/terminals.ts` 35 k, zod 60 k au total.

Ce qui ne rapporte rien : changer de minifieur. Terser (2 passes) contre le minifieur actuel sur les cinq plus gros morceaux : ±0,5 % (three +0,3 ko, session −0,4 ko). Écarté.

Constat utile : **la campagne publiée n'a aucun programme de terminal** (7 salles, `terminals` vide partout ; des entités `terminal` existent mais sans programme). Le moteur des terminaux (52 k rendus, ~10 ko gz) part pourtant au joueur avant la première image, parce que `world.ts` l'importe pour le construire. C'est exactement le cas que DP4 (docs/52) veut éviter : une mécanique qu'un niveau n'utilise pas ne doit rien lui coûter.

## 2. Principes

- Rien ne change pour le créateur : le Studio et le Lab chargent toutes les familles au démarrage, comme aujourd'hui.
- Le jeu charge une famille seulement si une salle de la visite en a besoin, **avant** la première salle (comme les lots de décor, ADR 0106, et les lignes au sol). Entrer dans une salle n'attend jamais.
- DP12 : un monde qui a besoin d'une famille absente **refuse de démarrer** avec un message clair, plutôt que de tourner sans le mécanisme.
- Chaque gain est mesuré avant/après, et le plafond du jeu est **abaissé** à la mesure (jamais relevé sans ADR).

## 3. Lots

| Lot | Contenu | Gain attendu | Risque |
|---|---|---|---|
| **OP-1** | Registre des familles de mécaniques (`runtime/families.ts`), première famille : les terminaux programmables. `world.ts` ne les importe plus ; le jeu les charge si une salle a des programmes ; Studio et tests les enregistrent d'office | ~10 ko gz sur le jeu | Faible : empreintes et tests des terminaux inchangés |
| **OP-2** | Modules d'édition hors de la session du jeu (reste de G7) : gizmo, pivot d'édition, sélection d'éditeur, `room-edit` | ~4 à 6 ko gz | Faible |
| **OP-3** | Famille optique et photo à la demande (projecteur, miroirs, disquettes) | ~8 ko gz pour une visite sans optique (pas la campagne actuelle, qui a la baie optique) | Moyen : `world.ts` les appelle à chaque tick |
| **OP-4** | Côté joueur : allocations par image et coût du tick mesurés (`bench:alloc`, `bench:sim`), corrections des points chauds trouvés | Moins de ramassage de mémoire, image plus régulière sur ancien PC | Faible |
| **GR-1** | Relief gratuit du kit (docs/engine/32 R2/L3) : arêtes et creux assombris dans les couleurs de sommet, à la génération, avec un plafond de noirceur pour ne jamais masquer un marquage ; réglage par profil (Éco garde l'aplat) | 0 au rendu, relief visible sous toutes les lampes | Moyen : changement d'aspect à valider à l'œil par greg |
| **GR-2** | Chanfreins low-poly des boîtes du kit (R3) | 0 au rendu (12 → 44 triangles par boîte) | Moyen : nombre de triangles à surveiller dans le Resource Monitor |

Ordre : OP-1, OP-2 (gagnent la marge qui manque au budget), puis GR-1 (ce que le joueur voit), OP-4, OP-3, GR-2.

## 4. Questions de retour pour greg

1. GR-1 change l'aspect de tout le kit (arêtes plus sombres) : préfères-tu un réglage par niveau (Réglages niveau → Moteur) ou un effet toujours actif sauf en Éco ?
2. Les gains de poids abaissent le plafond du jeu : d'accord pour garder cette règle (chaque ko gagné est rendu au budget des futures mécaniques) ?
