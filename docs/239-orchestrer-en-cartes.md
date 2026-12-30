# 239 · Orchestrer en cartes : l'affichage global (ORCH-GLOBAL)

Demande de greg (2026-12-29) : « on reviendra sur l'affichage global de toutes les infos de l'onglet Orchestrer ». Suite de [docs/174](174-orchestrer-clair.md). Décision : [ADR 0311](adr/0311-orchestrer-en-cartes.md).

## Ce qui gênait, sur Complexe (1440 × 900)

57 phrases de même poids, 9 visibles à l'arrivée, 26 à la suite pour le seul accueil ; un Sommaire de 24 lignes et cinq classements ; « À vérifier » deux fois, avec deux nombres (12 au centre, 4 à droite).

## L'écran

- **À l'arrivée**, une carte par groupe de phrases, sous chaque pièce : à gauche ce qui le lance, à droite ce qui se passe, avec le nombre de phrases et d'alertes. Survolée, elle éclaire ses objets dans la vue 3D, comme une phrase.
- **Un clic sur une carte** montre ses phrases seules. « ‹ Accueil » revient aux cartes. La phrase choisie se règle dessous, comme avant.
- **« Toutes les phrases »** rend la liste entière ; la recherche et « À vérifier » la traversent aussi.
- **Sommaire** : où (le niveau, les pièces, les groupes de la pièce montrée), puis le parcours du joueur, la vue d'ensemble et les lignes de production. Énigmes et objets reliés par un fil sont repliés sous leur nombre.
- Mémoires, messages, dialogues, animations… : des étiquettes sous les cartes, qui s'ouvrent d'un clic.
- Ce que dit « À vérifier » au centre n'est plus répété à droite. Les autres contrôles du niveau (porte qui ne s'ouvrira jamais, passage trop petit…) y restent.
- Huit phrases ou moins : pas de cartes, les phrases tout de suite. « Schéma » ne change pas.

## Comment les phrases se groupent

Rien n'est à ranger, rien n'est enregistré dans le niveau.

1. Les réactions d'une même énigme, avec les liens d'état qui touchent les mêmes objets.
2. Les autres, réunies quand elles nomment un même objet ; le groupe prend le nom de l'objet le plus cité.
3. Ce qui reste seul va dans « Autres ». Jusqu'à trois phrases, elles s'affichent telles quelles : une carte ne ferait que les cacher.

## Code

`phraseStories` (`src/content/logic-phrases.ts`) groupe et résume, sans DOM. `logic-phrases-view.ts` dessine les cartes, `logic-sommaire.ts` le Sommaire. Le jeu ne charge rien de cela.

## Limites

Un résumé dit deux noms de chaque côté, puis « +n » ; la bulle au survol les dit tous.

## La fiche d'une phrase, en quatre lignes (ORCH-FICHE)

La maquette choisie par greg montre la fiche en quatre lignes : **Quand**, **Seulement si**, **Faire**, **Combien**. Le mot est à gauche, ce qui se règle à droite.

- « Une seule fois par partie » est sorti des options : c'est le réglage le plus courant de la ligne « Combien ». Le reste des options est replié à côté.
- L'énigme et ses objets passent en bas ; la phrase n'est pas répétée sous elle-même.
- « Vue liste » et « Fermer » sont sur la ligne du nom.
- Aucun réglage n'est retiré. Dans un centre étroit, le mot repasse au-dessus.

## Relecture sur Complexe

- Dans un groupe ouvert, son nom est dans le titre seulement ; « ZIA · ZIA : réponse oui » devient « Réponse oui ».
- Sous sa phrase, une alerte ne répète pas son nom.
- Un message envoyé par une réponse à ZIA, un dialogue, un mot-clé ou un terminal n'est plus signalé « que rien n'envoie » : « À vérifier » passe de 12 à 4 sur Complexe.

## Un niveau simple (ORCH-SIMPLE)

- Rien de relié : « + Quand… faire… » et les modèles utilisables tout de suite. Ceux auxquels il manque des objets sont repliés sous leur nombre ; les filtres et la légende du graphe n'apparaissent qu'avec la première phrase.
- Une carte dit ce qui se passe, pas l'attente ni le test qui le précède.
- « Zone · stockage » n'est coupé en « Zone » que si aucun autre objet ne s'appelle ainsi.
- Un groupe seul dans sa pièce prend toute la largeur.
