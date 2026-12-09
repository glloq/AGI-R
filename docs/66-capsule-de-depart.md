# 66 · Capsule de départ de R-01 (lot CA-1)

Date : 2026-12-09. Demande de greg : intégrer la capsule atelier V4 (branche `asset/capsule-atelier-v4`) comme point de départ du robot, avec une animation de début de partie, une lumière, et une recharge limitée par la batterie de la capsule (très grande au départ). Décision : [ADR 0148](adr/0148-capsule-de-depart-de-r01.md).

## Vérification de la branche de référence

- `node --test prototypes/capsule-atelier-v4/reference.test.mjs` : 3 tests réussis (géométrie 114 triangles fermée, 30 en décor, poses, automate de départ, conservation de l'énergie).
- Les deux pages HTML sont autonomes (aucune ressource externe, aucun `eval`) ; elles restent des références et ne sont pas servies par le jeu.

## Ce que fait le moteur

| Partie | Où | Comportement |
|---|---|---|
| Données | `content/room.ts` (v74) | `capsule` : départ, ouverture totale ou façade, durée, réserve, durée de recharge, lumière |
| Géométrie | `content/capsule.ts` | repère du modèle, corps de collision, contacts, caméra de départ, transfert |
| Simulation | `runtime/capsules.ts`, `runtime/world.ts` | ouverture sur l'horloge, recharge, instantané, mode rendu dehors |
| Dessin | `rendering/capsule-visual.ts` (à la demande) | coque, capot, façade, vérins, bandeau et jauge lumineux |
| Lumière | `rendering/room-lights.ts` | lumière chaude courte, au tiers fermée, pleine ouverte |
| Session | `apps/session.ts`, `apps/session-hud.ts` | caméra de face, invite, clic, « Recharge en cours (réserve : N recharges) » |
| Studio | catalogue « Commandes › Départ et recharge de R-01 » | « Capsule de départ » et « Station de recharge », réglages dans l'inspecteur |

Taille par défaut : la V4 à 75 % (0,86 × 0,68 × 0,90 m) pour R-01 (38 cm, 40 cm de large). Une autre taille étire le modèle.

## Salle de test

`tests/e2e/fixtures/salles/capsule.json` : hangar sombre, capsule de départ (ouverture totale, réserve 120), station tournée vers l'est (façade seule, réserve 60), batterie de 30. Tests : `tests/capsule.test.ts`, `tests/e2e/capsule.spec.ts`.

## Questions de retour pour greg

1. Réserve par défaut : 100 000 unités (≈ 3 300 recharges d'une batterie de 30). Faut-il une valeur plus parlante, par exemple un nombre de recharges ?
2. Une batterie de robot qui n'est pas réglée dans le niveau : la capsule s'ouvre et éclaire mais ne recharge rien. Faut-il activer la batterie automatiquement dès qu'une capsule est posée ?
3. Mode « façade seule » : vue du robot au moment de sortir, comme le proposait la référence, ou la caméra habituelle (fait aujourd'hui) ?
4. Taille à 75 % de la V4 : à garder, ou plus près de R-01 ?
5. Variante décor empilable (30 triangles) : à ajouter au catalogue comme simple caisse ?
