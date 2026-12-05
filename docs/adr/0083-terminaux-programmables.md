# ADR 0083 — Les terminaux sont des programmes de données qui envoient des intentions

Date : 2026-12-05. Statut : accepté, implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel. Aucun auteur humain ne l'a encore essayé. Détail : [docs/47](../47-terminaux-programmables.md).

## Contexte

Les consoles AGI-R et les terminaux de la salle ne savaient que vérifier une réponse et émettre un signal. La demande : des terminaux interactifs bidirectionnels (dialogues, commandes, réponses conditionnelles, indices, réactions à la salle), configurables depuis le Lab sans JavaScript par énigme, testables sans rejouer le niveau, sans coût pour les anciens PC.

Trois questions structurantes :

1. Comment un terminal agit-il sur la salle sans devenir un second système de câblage concurrent d'Automatiser (ADR 0078) ?
2. Où vit le moteur, pour que le jeu, le Studio et le simulateur du Lab jouent exactement la même chose ?
3. Comment écrire des dialogues riches sans langage de script ?

## Décision

1. **Format v36, additif** (`src/content/terminals.ts`) : `terminals` (un programme par console ou terminal) et `terminalScenarios` (données d'éditeur). Listes fermées : 17 nœuds, 24 effets, conditions `all` / `any` / `not` sur des termes nommés, expressions régulières courtes et vérifiées. Pas d'expression évaluée, pas de code. Plafonds identiques dans tous les profils. Migration v35 → v36 : identité. Écrit d’abord en « v34 » sur une branche, renuméroté à la fusion de main (v34 : Config Mesh, v35 : mouvements des réactions).
2. **Un terminal émet des intentions, jamais des commandes d'objet.** Ses effets sur la salle se limitent aux messages et aux mémoires partagées. Une réaction d'Automatiser contrôle, agit, puis confirme ; le terminal peut attendre la confirmation (avec délai d'expiration) avant de l'annoncer. Automatiser gagne le déclencheur « Quand le terminal… » et l'action « Terminal » (ordres au terminal). Un seul maître par entrée d'objet reste la règle de l'ADR 0078.
3. **Conditions partagées.** `termHolds` lit les mêmes signaux, mémoires et animations pour les réactions et les terminaux ; les terminaux y ajoutent leurs propres termes (variables, compteurs, objets portés, disquette, mode, messages reçus, arguments).
4. **Un moteur par terminal, dans le pas fixe** (`src/runtime/terminal-engine.ts`), hébergé par le monde. Le Player, le Studio et le simulateur du Lab l'utilisent tel quel ; le simulateur y ajoute l'exécuteur de réactions réel dans un état isolé. Une salle sans programme n'instancie rien.
5. **Bus d'événements étendu, compatible** (`src/core/bus.ts`) : abonnements uniques, filtres, propriétaires libérés d'un coup, report au-delà de la limite par pas, profondeur de cascade, garde de boucle par clé et par fenêtre de pas, journal éteint par défaut. Les événements (instants) sont distincts des états (signaux, mémoires, variables).
6. **Tout l'état est dans l'instantané** (conversation en cours, file, historique borné, indices, variables de portée terminal) ; les variables de portée partie sont une table partagée par les salles d'une partie.
7. **Interface du joueur en DOM sur un seul rendu** : l'écran partagé décale l'objectif de la caméra existante ; aucun second rendu, aucune boucle supplémentaire.
8. **Page « Terminaux » chargée à la demande** dans le Studio, éditant le même document que les autres ateliers (une modification = un pas d'annulation, validée par le schéma de la salle).

## Options écartées

- **Laisser le terminal commander les objets** : deux maîtres pour une même entrée, conflits avec Automatiser, « porte ouverte » affiché sans que la porte le soit.
- **Langage de script ou expressions** (même restreint) : surface d'attaque, outillage à écrire (analyse, erreurs, éditeur), contraire à « pas de code arbitraire dans les contenus ».
- **Moteur dans l'interface** (DOM) : le simulateur et les tests n'auraient pas joué la même chose que le jeu ; pas de sauvegarde au pas près.
- **Second rendu pour la vue sur le terminal** : coût direct sur les anciens PC.
- **Références vers une bibliothèque avec surcharges locales** : reportées (voir Conséquences) ; les modèles et imports sont des copies indépendantes.

## Conséquences

- Coût mesuré (machine de développement, non qualifiant) : au repos, écart dans le bruit ; une session active ≈ +1,5 µs par pas ; une saisie ≈ 14 µs. Bancs existants sans régression mesurable après allègement du bus (docs/47 § 10).
- Les réponses et mots de passe sont lisibles dans les données livrées au navigateur : ce n'est pas un mécanisme de secret.
- Les bibliothèques partagées par référence restent à faire ; un format `agi-r-terminal` (export / import d'un programme) existe déjà.
- Prochain ADR libre : 0084.
