# 110 — Pose des conduits refondue (lot CONDUITS-3)

Demande de greg (2026-12-18, rappelée le 2026-12-19) : rendre la création, l'édition et la
suppression des conduits beaucoup plus simples et intuitives, en gardant les points 3D (hauteur,
angles) ; contrôler facilement les ouvertures et les raccordements ; changer facilement les styles et
les tailles.

## Ce qui gênait (outil « Conduits » après CD-7)

1. **Neuf « types » à choisir avant de tracer** (simple, trappe, automatique, croisement, montée,
   chute, téléportation, cul-de-sac, clé) : ce ne sont pas des sortes de conduits mais des réglages
   d'un bout ou d'un endroit du conduit. Il fallait savoir avant de tracer ce qu'on voudrait après.
2. **Deux formulaires de style** : « Réglages » replié pour le prochain conduit, une autre liste de
   champs pour le conduit choisi. Même réglage, deux endroits.
3. **Les bouts réglés par des listes** « Départ / Arrivée », sans lien visible avec la boule du bout.
4. **Trou, grille, ventilateur** : un bouton, puis un clic dans la vue, puis « côté N » dans une liste ;
   le ventilateur par une case « côté N » sans voir lequel.
5. **Pas de moyen de prolonger un conduit** : il fallait déplacer ses points ou le retracer.
6. **Supprimer** : seulement depuis la fiche du conduit choisi.

## Principe retenu

Un conduit se trace d'un geste, toujours du même type ; **tout le reste se règle là où on clique** :

| On clique… | Le panneau propose |
| --- | --- |
| le sol (rien de choisi) | un nouveau conduit (glisser : droit ; clics : coudes), au style courant |
| un **bout** (boule jaune) | Ouvert / Trappe commandée (⚡) / Trappe automatique / Fermé (+ téléportation) ; hauteur ; « Raccourcir ». Puis un clic au sol **prolonge** le conduit depuis ce bout |
| un **point** (boule blanche) | hauteur, au sol, retirer |
| un **endroit du conduit** | Trou (chute), Grille, Ventilateur, Point, à cet endroit |
| la boule verte | tout le conduit glissé (inchangé) |

- **Une seule carte « Style »** : gabarit, hauteur intérieure, habillage (pastilles de couleur),
  intérieur, lumière, LED. Elle règle le conduit choisi, sinon les prochains. « Garder pour les
  prochains » copie le style du conduit choisi ; « Appliquer à tous » le met sur tous les conduits du
  niveau (pas la hauteur, qui peut être refusée par les passages).
- **Raccordements** : finir un tracé (ou un prolongement) sur le côté d'un autre conduit le raccorde,
  comme avant (PL-14c) ; le bout raccordé l'affiche (« Raccordé au conduit … ») au lieu des choix de
  bout.
- **Sur ce conduit** : la liste de ce qu'il porte (trous, grilles, ventilateurs, téléportations), un ×
  par ligne.
- **Supprimer** : 🗑 en tête du conduit choisi, × dans la liste du niveau, Suppr. Échap lâche d'abord le
  bout, le point ou l'endroit, puis le conduit.

## Données

Aucun champ nouveau : mêmes `floorPlan.ducts` (points, levels, hatch, hatchAuto, capped, openings,
fans, look, light, fill, leds) et `portals`. Une opération pure de plus, `extendDuct`
(floor-plan-ops.ts) : le conduit garde son id, ses bouts et ce qu'il porte ; prolongé par son départ,
les côtés qu'il avait avancent du nombre de points ajoutés ; un ancien bout resté en ligne droite est
retiré (un côté au lieu de deux).

## Retiré

`src/content/duct-presets.ts` (les neuf types) : chaque type est maintenant un réglage de bout ou
d'endroit. La « Montée » se fait par les hauteurs des points (Page↑ en traçant, Maj ou Y en glissant).

## Suite possible

- Un prolongement qui change d'étage (le schéma garde un étage par conduit).
- Des styles nommés par l'auteur (au-delà de « Garder pour les prochains »).
