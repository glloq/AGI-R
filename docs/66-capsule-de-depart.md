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

Taille par défaut (lot CA-4, greg 2026-12-13 : un tiers plus petite, R-01 y rentre à peine) : 0,57 × 0,48 × 0,60 m, la V4 à 50 % en largeur et en profondeur, 53 % en hauteur. Dedans : 48 cm de large pour les 41 cm des chenilles, 52,5 cm de long pour les 49 cm du tank compact (pince et tête repliée comprises), 33,6 cm sous le capot fermé pour les 32 cm de la tête repliée baissée. Le tank déplié (38 cm) n'y tient pas fermé : il démarre replié et se relève dehors. Une autre taille étire le modèle (les capsules déjà posées gardent la leur, 0,86 × 0,68 × 0,90 avant CA-4).

## Salle de test

`tests/e2e/fixtures/salles/capsule.json` : hangar sombre, capsule de départ (ouverture totale, réserve 120), station tournée vers l'est (façade seule, réserve 60), batterie de 30. Tests : `tests/capsule.test.ts`, `tests/e2e/capsule.spec.ts`.

## Réponses de greg (2026-12-09) et lot CA-2

1. La grosse batterie est bien celle de la capsule (réserve, 100 000 par défaut) : gardé.
2. Batterie de R-01 activée d'elle-même à la pose d'une capsule : fait (`withCapsuleBattery`, au premier ajout d'une capsule dans un niveau sans batterie : capacité 90 depuis HJ-6, réglages par défaut de l’inspecteur du robot ; un auteur qui la retire ensuite la garde retirée).
3. Taille à 75 % de la V4 : gardée, puis réduite d'un tiers le 2026-12-13 (CA-4, voir plus haut).
4. Variante décor : « Caisse de capsule (décor) » (`kit:capsule-crate`, lot de décor 27, 30 triangles comme la variante `decor` de la maquette), dans la même rubrique du catalogue ; elle s'empile comme toute caisse. Ouverte et vide, panneau avant relevé : « Caisse de capsule ouverte et vide (décor) » (`kit:capsule-crate-open`, même lot).

5. Sortie en mode « façade seule » : uniquement en vue robot, tête baissée (lot CA-3, [ADR 0150](adr/0150-tete-repliee-du-tank-compact.md)). R-01 y part en tank compact, tête repliée, si le niveau l'autorise, sinon la tête baissée de 30° ; il se redresse une fois dehors.

Design validé de la tête repliée (mode compact, ADR 0150) : vérin rentré replié de 90° vers l'avant, tête posée à l'avant du tank, vue robot imposée, 45° vers le bas (30° jusqu'au 2026-12-27), 85° vers le haut, 12° sur les côtés.

## Scène de départ (greg, 2026-12-22)

- Lampe et batterie : la lampe (socle et tube) est sur le mur du fond de la boîte, elle ne bouge plus avec la porte ; la jauge de batterie est seule au milieu de l'intérieur de la porte. Les parties lumineuses restent un seul objet dessiné.
- Capsule de départ « façade seule » : éteinte (lampe, jauge, lumière de la pièce) jusqu'à la porte ouverte, puis une pulsation et une montée progressive, 2 s en tout (`CAPSULE_LIGHTING`, `capsuleLampLevel`). L'état est dans le World (`Capsules.lamp`), enregistré dans l'instantané pendant l'allumage.
- La porte est à mi-course quand l'image du jeu est là (trait vert ouvert, `bootReveal`, 1,85 s) : les yeux de R-01 la voient finir de se lever (2,65 s pour une porte de 1,6 s, jamais après la fin du démarrage) ; elle a commencé dans le noir. La capsule « ouverture totale », vue du dehors, garde son rythme (fin du démarrage) et sa lueur.
