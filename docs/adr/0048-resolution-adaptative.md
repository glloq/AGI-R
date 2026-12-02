# ADR 0048 — Résolution adaptative facultative, régulateur à essais espacés

Date : 2026-12-02. Statut : accepté, **implémenté et testé, non qualifié matériel**. Applique M3 de docs/32.

## Contexte

Le coût d'une image est proportionnel au nombre de pixels. Les profils fixent une échelle (65 % en Éco, 100 % sinon) quel que soit le matériel. docs/03 autorise une résolution dynamique « optionnelle, jamais imposée au test normal ».

## Décision

- Un régulateur **pur** (`src/core/resolution-governor.ts`) reçoit l'intervalle entre deux images dessinées et rend la part de la résolution du profil à dessiner. Contrat : [docs/engine/13](../engine/13-contrat-ordonnanceur.md).
- **Baisse sur preuve** (1,5 s sous la cible), **remonte par essai** : la cadence étant plafonnée, tenir la cible ne mesure pas la marge. Un essai qui échoue est annulé et double l'attente avant le suivant (8 s à 2 min).
- **Option du joueur, désactivée par défaut.** Un niveau peut l'interdire. Jamais en édition. Le Benchmark reste à résolution fixe, sauf `?adaptive=1`, inscrit dans le rapport.
- Ne change ni la simulation, ni la cadence cible, ni les lumières, ni l'interface.

## Alternatives écartées

- **Profil choisi automatiquement en jeu** (passer de Normal à Éco sous charge) : change le nombre de lumières et d'ombres, donc recompile des shaders en plein jeu et modifie l'ambiance de la salle.
- **Régulation sur le temps GPU** : le minuteur n'existe pas partout (absent en rendu logiciel, désactivé sur plusieurs navigateurs).
- **Activation par défaut** : contraire à docs/03 sans accord du concepteur. Laissée en décision à valider.

## Conséquences

- Mesuré en rendu logiciel : Normal +8 à +25 %, Qualité +60 à +86 % d'images par seconde, descente du régulateur comprise ([docs/engine/11 § 3](../engine/11-benchmarks.md)).
- Les délais et le plancher de 50 % sont des valeurs de départ ; **qualification** sur matériel réel non faite (pompage visible ou non, écrans 60 Hz).
