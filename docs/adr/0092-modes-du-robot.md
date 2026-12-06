# ADR 0092 — Modes du robot : tank compact, tank debout, humanoïde

Date : 2026-12-06. Statut : accepté. Implémenté et testé (unitaire, navigateur en rendu logiciel). Schéma des salles v44 (additif, migration identité). Non qualifié sur matériel. Modèles 3D des modes : à faire (v3 du robot).

## Contexte

Demande du concepteur : pouvoir changer le mode du robot et placer les icônes correspondantes sur l'écran du joueur, à côté de la barre des capacités (ADR 0087) :

- **tank compact** : la tête rentrée dans le châssis. En vue robot (1ʳᵉ personne), la caméra ne fait que monter et descendre. Même déplacement que le tank debout ;
- **tank debout** : le robot actuel (son modèle définitif arrive avec la v3) ;
- **humanoïde** : voit plus haut, à hauteur de table.

Le concepteur précise que ces comportements seront repris sur un modèle 3D adapté au game design ; l'objectif immédiat est le sélecteur à l'écran.

Audit : le moteur n'avait aucune notion de mode. Il avait déjà un **cou télescopique** réel (`RobotBody.head`, de −10 à +12 cm, touches & et é). Ce cou fixe la hauteur de collision (`body.height`), les yeux (`robotSight`), la lampe, le projecteur et le cadrage du terminal. La règle « pas de faux switch » (docs/30 § 2, AGENTS.md) interdit d'afficher un sélecteur qui ne fait rien.

## Décision

1. **Les modes s'appuient sur le cou existant**, sans nouveau système de collision. Chaque mode a un profil (`ROBOT_MODES`, `runtime/robot-body.ts`) :

   | Mode | Cou (min, max, au passage) | Visée de la tête | Hauteur | Yeux |
   |---|---|---|---|---|
   | `compact` | −0,10 fixe | tangage seul (lacet et roulis à 0) | 0,28 m | 0,24 m |
   | `tall` | −0,10 à +0,12, repos 0 | lacet, tangage, roulis | 0,38 m | 0,34 m |
   | `humanoid` | +0,42 fixe (`HUMANOID_LIFT`) | lacet, tangage, roulis | 0,80 m | 0,76 m |

   Tout ce qui lit le cou suit sans changement : collisions (passer sous une poutre), yeux et photos, lampe, projecteur, terminal. La conduite est la même dans les trois modes.
2. **État dans le World, rejouable** : `body.mode`, action `{ type: 'mode', mode }` (journalisée et rejouée comme les autres), instantané `body.mode` (absent : tank debout). Le changement est refusé si le niveau n'autorise pas le mode (`off`), ou si la place manque au-dessus du robot pour se redresser (`space`, même test que le cou). Passer en compact replace la tête droit devant. `World.modeRefusal` donne le motif ; la ligne d'état le dit (« Tank debout : pas la place de se redresser ici »).
3. **Niveau (v44)** : `settings.robotModes = { allowed: [...], start? }` (au moins un mode, chacun une fois, le départ parmi eux). Absent : le tank debout seul, comme avant. Le robot commence dans le mode de départ, cou à sa hauteur.
4. **Sélecteur à l'écran** (`apps/robot-mode-hud.ts`) : en haut à gauche, avant la barre des capacités, dans un même conteneur `.robot-hud`. Une icône par mode autorisé, le mode actuel en orange, les autres en gris ; infobulle (nom, état, touche). `role="radiogroup"`, chaque icône `role="radio"`. **Masqué quand le niveau n'autorise qu'un mode** (rien à choisir, comme la barre ne montre que ce que le niveau propose). Touche **M** : mode suivant ; clic sur une icône : ce mode (le canvas garde le clavier). Écrit seulement quand le mode ou la liste change (une comparaison par pas de simulation, aucune écriture DOM au repos).
5. **Glyphes** : trois symboles du sprite partagé (`mode-compact`, `mode-tall`, `mode-humanoid`, 13 symboles en tout). Ils **remplacent le glyphe « transformation »**, jamais utilisé : la transformation, c'est le changement de mode.
6. **Session** : la visée de la tête (vue robot, orbite qui oriente la tête) est bornée par le profil du mode. La caméra orbitale vise les yeux du mode (inchangé pour le tank debout).
7. **Lab** : « Réglages niveau » › Robot › « Modes du robot » : pour chaque mode, l'icône, « Autorisé » et « Au départ » ; le dernier mode autorisé ne peut pas être retiré. Scène `?scene=modes` (`content/robot-modes-lab.ts`) : poutre basse (dessous à 33 cm) que seul le compact franchit, plaque derrière, table avec un repère visible en humanoïde. Objectif Lab : la plaque.

## Conséquences

- Schéma v44 additif ; l'étape v43 → v44 ne change que la version (même empreinte). Les anciens instantanés se restaurent en tank debout. Un instantané dans un mode que le niveau n'autorise pas est refusé.
- Player, Studio-test et Lab partagent le même runtime : l'essai d'un niveau édité montre le sélecteur tel quel.
- Coût : une comparaison de chaînes par pas de simulation ; DOM écrit au changement seulement. Pas de benchmark dédié.
- Limites (à reprendre avec le modèle v3) :
  - le modèle 3D reste celui du tank : en humanoïde, le cou télescopique s'étire jusqu'à 76 cm ; en compact, il est au plus bas, la tête n'est pas encore « dans » le châssis ;
  - l'humanoïde roule comme le tank (pas de marche, pas de marche d'escalier, même portée de pince) ;
  - pas d'action de réaction pour changer ou verrouiller un mode en jeu, pas de condition « le robot est en mode … » ;
  - pas d'avertissement de la Vérification si le départ du robot ne laisse pas la place à son mode de départ.
