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

## Réponses de greg (2026-12-09) et lot CA-2

1. La grosse batterie est bien celle de la capsule (réserve, 100 000 par défaut) : gardé.
2. Batterie de R-01 activée d'elle-même à la pose d'une capsule : fait (`withCapsuleBattery`, au premier ajout d'une capsule dans un niveau sans batterie : capacité 30, réglages par défaut de « Réglages niveau » ; un auteur qui la retire ensuite la garde retirée).
3. Taille à 75 % de la V4 : gardée.
4. Variante décor : « Caisse de capsule (décor) » (`kit:capsule-crate`, lot de décor 27, 30 triangles comme la variante `decor` de la maquette), dans la même rubrique du catalogue ; elle s'empile comme toute caisse.

Encore ouvert : vue du robot à la sortie en mode « façade seule » (aujourd'hui la caméra habituelle).
