# Pièce ou placard sous un escalier (PLACARD-1)

Demande de greg (2027-01-01) : « une pièce/cagibit sous l'escalier, les murs ont des énormes trous et les murs sont trop rectangles ».

## Ce que fait le Lab

Outils › Escaliers et ascenseurs, un escalier **droit** entre deux étages, réglage « Dessous » :

- **Placard à porte basse** : les côtés suivent la pente de l'escalier et touchent sa sous-face sur toute la longueur. Ils prennent la matière des murs de la pièce. Contre un mur de la pièce, le placard n'en construit pas un second.
- **La porte basse se déplace** comme les autres portes : on la choisit, puis « Déplacer » (ou X et Z dans « Place et taille »). Elle se pose dans le mur du placard le plus proche, le bout ou un côté. Près du pied de l'escalier, elle s'arrête où la hauteur suffit.
- **Ouvert** : un mur intérieur, le mur d'une pièce ou un linteau qui passe sous la volée s'arrête à elle, en pente. Ses ouvertures restent celles de l'outil Pièces. Un mur posé le long du bord de l'escalier reste entier : il ferme la cage d'escalier.

Un escalier « plein » est un bloc jusqu'au sol : rien n'est coupé, rien ne tient dessous.

## Comment

- `src/content/under-flight.ts` : `wallAlong` (un mur le long de la volée) et `wallsUnderFlight` (les murs du plan, appelé par `withStairs`). Un côté est une seule boîte inclinée (`shear`, déjà utilisé par les conduits en pente), soit 12 triangles et un seul objet. Ses collisions suivent la pente (`content/slant-bodies.ts`).
- `floorPlan.stairs[].closetDoor` (facultatif, sans migration) : `{ side: 'left' | 'right' | 'end', at }`. Absent : au milieu du bout haut, comme avant.
- `planWithMovedDoors` écrit ce champ quand la porte `plan-stairs-<id>-porte` est déplacée.
- Matière d'un mur en pente posé à plat : dessinée à sa taille depuis le pied (`surfaces/patches.ts`), les briques se suivent d'un mur à l'autre.

## Limites

- Une pièce du plan sous l'escalier doit être découpée dans la pièce du bas : deux pièces ne se chevauchent pas. Le placard évite ce travail.
- Une porte du plan plus haute que la volée au-dessus d'elle n'est pas raccourcie : la poser vers le bout haut.
- Un niveau déjà enregistré garde ses anciens murs jusqu'au prochain changement de son plan.
