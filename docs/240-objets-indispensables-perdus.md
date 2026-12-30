# 240 · Objets indispensables que le joueur peut perdre (PERTES-1)

Demande retenue par greg le 2026-12-29, lancée le 2026-12-30 : prévenir l'auteur quand le joueur peut perdre ou coincer une clé ou une caisse sans laquelle le niveau ne se finit plus.

## Pour l'auteur

**« À vérifier »** (Construire, Réglages, Orchestrer) gagne une ligne par objet, cinq au plus. Un clic choisit l'objet.

| Alerte | Quand |
| --- | --- |
| La **caisse** peut finir dans un trou noir | un trou de sa pièce est assez grand pour qu'aucun bras ne l'atteigne plus, ni du bord, ni d'une plateforme |
| La **caisse** peut tomber à l'étage du dessous | un trou du sol sans rambarde est dans sa pièce, sa plaque de poids est en haut, rien ne remonte |
| La **clé** peut rester derrière | R-01 peut passer sans elle un passage sans retour (conduit en descente, trou, téléportation à sens unique) |
| La **clé** peut devenir impossible à prendre | au moins quatre objets qui ne se posent nulle part peuvent remplir les mains de R-01 |

« Clé » vaut pour tout objet attendu par un socle : carte, fusible, module.

## Quand rien n'est dit

- Le niveau se finit sans l'objet, ou une autre caisse suffit à la plaque.
- Une réaction « Remettre à sa place » existe pour la caisse, ou un robot la porte.
- La caisse est sur sa plaque dès le départ.
- Un terminal donne ou reprend la clé.
- **Une caisse dans un coin** : essayé dans le moteur, R-01 l'en sort toujours en tournant contre elle. Ce n'est donc pas une perte.

## Dans le code

- `content/level-losses.ts` : les quatre cas. Lu par `levelReview` seulement, jamais par le jeu.
- `levelWithout` (`content/level-journey.ts`) : relit le parcours ([docs/230](230-parcours-du-joueur.md)) comme si l'objet ne servait jamais. S'il n'y a plus de fin possible, l'objet est indispensable.

## Limites

- Il faut un plan de pièces, et une fin de niveau ou des objectifs.
- Le trou est cherché dans la pièce de départ de la caisse seulement.
- Ne sont pas regardés : une caisse poussée dans un escalier, une porte trop étroite pour elle, un objet porté sans socle, une disquette.
- Ne rien signaler ne prouve pas qu'on ne peut rien perdre.
