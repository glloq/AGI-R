# 231 · Tous les textes du niveau (TEXTES-2)

Demande de greg (2026-12-29) : relire et corriger d'une traite les dialogues, les affiches et les messages. Décision : [ADR 0303](adr/0303-textes-du-niveau-lus-jamais-recopies.md).

## Pour l'auteur

**Réglages du niveau › Textes.** Tout ce que le joueur lit ou entend, rangé par sorte, puis par ce qui le porte. Une conversation se lit dans l'ordre où elle se déroule.

| Sorte | Contenu |
|---|---|
| Dialogues des IA | nœuds de conversation, réponses proposées au joueur, relances, réponses à ce qu'il écrit, répliques types |
| Messages | messages et défaites d'Orchestrer, haut-parleurs, CLERK, fin du niveau, nom d'un compte à rebours |
| Affiches et écrans | affiches, papiers, versos, titre d'un tableau de scores |
| Objets | questions et indices des terminaux, disquettes, noms des crans et des étages, textes à lire (E) |
| Niveau | titre, étages, chargement, Neural Boot, démarrage de R-01, Ghost Protocol, console |
| Noms d'objets | le nom que montre la fenêtre d'un objet, ou un haut-parleur |

- **Corriger** : écrire dans le champ. Entrée passe au texte suivant, Échap rend le texte d'avant. Le navigateur souligne les fautes. Une correction = une annulation.
- **Chercher** ignore les accents et les majuscules. **Remplacer** change le mot exact dans les textes montrés, en une seule étape ; sans mot de remplacement, il le retire.
- **Qui parle** ne garde qu'une IA. Dans ZIA, « Relire tous ses textes › » ouvre cette liste pour l'IA choisie.
- **Ouvrir ›** mène à l'objet, à la réaction ou à la conversation, **Nœud ›** au nœud même. En revenant, la liste est au même endroit.
- **Une valeur entre accolades** ([214](214-valeur-dans-un-texte.md)) se lit par le nom de sa mémoire et reste la même, où qu'elle soit. « Remplacer » n'y touche jamais. Si une correction en perd une, le bas de la fenêtre le dit.
  « + valeur » en insère une là où le jeu l'affiche : messages, affiches de texte, et tout ce que dit une IA.
- Un texte refusé (trop long, vide) reste dans son champ, avec la raison.

## Dans le code

- `content/level-texts.ts` : `levelTexts(room)` donne chaque texte avec son chemin dans le document, sa longueur permise et l'endroit qui le règle. `withText` écrit à ce chemin.
- `apps/level-texts-tab.ts` : l'onglet, chargé avec les réglages du niveau. Rien dans le jeu.
- **Un champ de texte ajouté au niveau** doit entrer dans `levelTexts`, ou dans la liste `NOT_READ` de `tests/level-texts.test.ts` avec sa raison : ce test parcourt le schéma et échoue sinon.
- Quand un champ accepte « + valeur », lui donner `values: true` dans `levelTexts`.

## Limites

- On corrige des textes, on n'en crée pas et on n'en vide pas : cela se fait sur l'objet ou le nœud.
- Absents : ce que le joueur doit taper, les étapes d'une mémoire, les mots dessinés dans une image, les répliques communes à tous les niveaux, les objectifs (seul le Lab les montre).
- Une seule langue.

## Essayer

Complexe › Réglages du niveau › Textes : 163 textes le 29 décembre 2026.
