# 140 — Cohérence du Lab (lots LIENS)

Objectif de base du projet (greg, 2026-12-22) : garder la cohérence entre toutes les parties du Lab
et mieux aider à créer des niveaux simples et complexes, avec toute la logique voulue par l'auteur.
Les découvertes sont partagées avec greg au fil de l'eau. L'intérieur de « Construire » et de
l'inspecteur appartient au lot INSPECTEUR-4 ; ce chantier regarde les passages entre les parties.

## Ce que l'audit a montré (2026-12-22)

1. Les parties ne disaient pas la même chose. Complexe affichait « Aucun problème » dans
   « Construire » et « À vérifier (2) » dans « Orchestrer ».
2. Un niveau impossible à finir passait pour bon : porte que rien n'ouvre, commande sans effet,
   pièce sans accès, aucune fin.
3. Une remarque ne menait pas toujours à l'endroit où elle se règle. Un message envoyé par un mot-clé
   de ZIA ouvrait les objectifs.
4. L'objet choisi n'est pas repris par tous les ateliers (ZIA et Meshs ne lisent pas la sélection : lu dans le code, à confirmer à l’écran en LIENS-2).
5. Un objet cité ailleurs ne peut pas être supprimé, et le refus ne mène pas à ce qui le cite.

## Règles

- **Une seule liste à vérifier** : `levelReview` (`src/content/level-review.ts`). « Construire »,
  « Réglages du niveau › Vérification » et « Orchestrer » en montrent les lignes. Une vérification
  nouvelle s'ajoute là, jamais dans un seul atelier.
- **Prudence** : une vérification se tait dans le doute. Un objet nommé quelque part compte comme
  utilisé, un passage fermé compte comme un accès. Ne rien signaler ne prouve pas que le niveau est
  soluble.
- **Trois gravités** : erreur (ne se joue pas), avertissement (sans doute un oubli), à finir (rien de
  cassé, pas compté comme un problème).
- **Un seul chemin d'ouverture** : `openLogic(target)` (`src/apps/lab-editing.ts`) mène d'un atelier
  à la ligne qui règle le point.

## Lots

| Lot | Contenu | État |
| --- | --- | --- |
| LIENS-1 | Liste commune, « Ouvrir », liens entre ZIA et « Orchestrer » | fait |
| LIENS-2 | L'objet choisi suit l'auteur d'un atelier à l'autre | à faire |
| LIENS-3 | Suppression d'un objet cité : dire où, y mener | à faire |

L'assistant « nouveau niveau en 3 étapes » (NIVEAU-1) a été refusé par greg le 2026-12-21.
