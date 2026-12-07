# ADR 0128 — Tracés et lignes au sol : chemin calculé dans le Studio, rubans dans le jeu

Date : 2026-12-07. Statut : **accepté**. Lots L0, L1, L2 et L3 implémentés et testés (unitaire, navigateur en rendu logiciel), non qualifiés sur matériel ; L4 à faire. Étude : [docs/54](../54-lignes-au-sol.md).

## Contexte

On veut tracer des bandes de couleur au sol entre plusieurs points. Elles traversent des portes et passent sur des trappes, et elles contournent toutes seules les gros meubles. Ce sont du décor pour l'instant, mais elles pourront devenir des indices.

Plus tard, des câbles, des tuyaux et des chemins de câbles reprendront le même principe : une liste de points, et une géométrie générée.

Contraintes : docs/03 (20 i/s, vieux PC, appels de dessin comptés), budget du paquet du jeu (394 ko, objectif 350), limite de 150 entités par salle, et la règle « aucun indice retiré par un profil ».

## Décision

1. **Un tableau `routes` à la racine du document de salle** (schéma v55, migration v54 → v55).
   - Chaque tracé a un `profile`. Seul `floor-line` existe en v55.
   - Les tracés ne sont pas des entités : ils n'entament ni `ROOM_LIMITS` ni `MAX_STRUCTURE`.
   - Limites : 32 tracés par niveau, 64 points et 16 ancres par tracé.
2. **Le chemin se calcule dans le Studio et s'écrit dans le niveau.**
   - L'auteur pose des **ancres**. Un A\* sur une grille de 10 cm, avec une pénalité par virage, contourne les obstacles et passe par les ouvertures du plan.
   - Le résultat, `points`, est enregistré. Le jeu ne lit que `points`.
   - `anchors` et `avoid` sont des données d'édition, retirées par `gameLevel`.
   - Le calcul d'itinéraire n'entre jamais dans le paquet du jeu.
3. **Le jeu génère des rubans plats en couleurs par sommet**, pas de texture.
   - Tous les tracés d'un niveau forment **un seul maillage**, avec un matériau à décalage de profondeur : +1 appel de dessin par niveau.
   - Sur un support mobile (trappe), la ligne est découpée sur l'empreinte du support, et le morceau suit le support : +1 appel par support, au plus 4.
   - Plafond : 4 000 triangles, **le même dans tous les profils**.
   - Le module est importé à la demande, seulement si le niveau a des tracés.
4. **Palette fermée de six couleurs**, plus le hachuré jaune et noir. Pas de couleur libre : le contraste reste garanti, et un test de lisibilité restera possible.
5. **L'outil vit dans la vue 3D de « Construire »**, comme outil de la colonne d'outils (« Ligne au sol », raccourci `T`), et non dans le catalogue : une ligne n'est pas un objet, et `L` est déjà le verrou.
   - Gestes de l'outil Murs : clic pour une ancre, Entrée ou double-clic pour terminer, Échap pour abandonner, Retour arrière pour retirer la dernière ancre ; `Maj` donne un tronçon droit.
   - Sans `Maj`, un tronçon est en L (un coude, parallèle aux axes) jusqu'à l'évitement de L2. Le caractère droit ou en L se déduit des points enregistrés : rien de plus dans le format.
   - Une barre en haut de la vue porte les réglages. Toute modification passe par le commit de l'éditeur : un pas d'annulation par ligne terminée, par ancre glissée, par réglage changé.
   - Les poignées ne sont que sur les ancres.

## Conséquences

- La campagne actuelle n'a pas de lignes : 0 ko de plus pour elle. Un niveau avec des lignes télécharge 3,5 ko gz de plus (mesuré).
- Le premier téléchargement du jeu passe de 393,2 à 394,0 ko gz : le schéma et le branchement. C'est exactement le plafond : le prochain ajout au paquet du jeu devra être compensé.
- **Relief** (décidé avec l'auteur) : une ligne suit les rampes, les escaliers (marche et contremarche) et les marches basses, selon les règles du robot (`runtime/terrain.ts`), que la vue passe au générateur. Un escalier de 5 marches coûte 20 triangles.
- Une ligne ne bouge pas quand un meuble est poussé en jeu : elle est peinte. Dans le Studio, déplacer un meuble relance le calcul des tronçons évités qui le croisent, dans la même action d'annulation.
- Les câbles et tuyaux réutiliseront le schéma, les ancres, les aimants et l'outil. Seuls leur générateur et leur calcul d'itinéraire en 3D seront nouveaux.
- L'outil (L1) pèse environ 5,7 ko gz dans le module d'édition du Lab, chargé à la demande. Il n'importe de `room.ts` que des types, pour ne pas ajouter d'exports au bloc `room` du jeu : le jeu reste à 394,0 ko gz.
- L'évitement (L2, `content/floor-line-avoid.ts`) pèse environ 3,7 ko gz dans le même module d'édition. Médiane mesurée : 2,2 ms pour 20 × 20 m encombrés. Il se fait dans le commit de l'éditeur, qui recalcule aussi les lignes touchées quand un objet change : un seul pas d'annulation.
- Les trappes (L3) : le morceau de ligne sur un couvercle (mécanisme `door` ou `slider`, au plus 10 cm d'épaisseur, dessus à moins de 25 cm du sol) a son propre maillage, avec le même matériau, qui suit l'objet du support : +1 appel de dessin par support, 4 au plus par niveau. Pour tenir le plafond du jeu (le premier essai le passait à 394,3 ko), tout le suivi est dans le module des lignes chargé à la demande : la vue lui passe la scène, le canevas (attributs de diagnostic) et une fonction qui retrouve l'objet d'un support. Le jeu reste à 394,0 ko gz, à 14 octets du plafond.
- Un obstacle couvre au moins 0,25 m² (et non 0,15 m² comme prévu), pour qu'une chaise ne soit pas contournée.
- Le choix « droit » d'un tronçon n'est pas stocké : un tronçon droit parallèle à un axe peut être recalculé si un meuble vient dessus. Le stocker demanderait un champ de plus, donc un schéma v49 ; ce n'est pas fait tant que le cas reste rare.
- Les chiffres de docs/54 sont des estimations. Le lot L0 les remplace par des mesures sur la scène de qualification, avant tout réglage de plafond.

## Alternatives écartées

- **Marquages texturés** (`decal`) : une texture et un appel par ligne, flous de près.
- **Lignes dans les lots statiques** : le décalage de profondeur toucherait tout le décor ; sans lui, la ligne scintille avec le sol sur les vieux GPU.
- **Calcul d'itinéraire au chargement dans le jeu** : du code et du temps de chargement en plus, et un tracé qui pourrait changer selon l'état de la salle.
- **Lignes en entités** : elles consommeraient la limite de 150 objets, et chacune serait un objet en édition.
- **Courbes de Bézier à poignées** : peu intuitives en 3D, et sans intérêt pour un marquage au sol, qui est droit.
