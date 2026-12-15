# O02d — Revue auteur et protocole d'acceptation
Statut : PRÊT À SOUMETTRE / NON VALIDÉ AUTEUR. Date : 2026-12-15. Ce formulaire de revue ne contient aucune réponse présumée. La demande « continuer » autorise l'étude, pas les six décisions ci-dessous.

## Décisions (propositions par défaut)
| ID | Question | Proposition | Validation / alternative |
|---|---|---|---|
| D01 | Vue d'ouverture | Mixte initiale, dernière vue par feuille ensuite ; accès direct propriétaire | à renseigner |
| D02 | Palette | contextuelle objet/port/étape, menu neutre conservé | à renseigner |
| D03 | Sous-nœud | aperçu modal et onglet édition, modal éditable si besoin après essai | à renseigner |
| D04 | Cycle | liste compacte + inspecteur, timeline native conservée ; branche/parallèle à étudier | à renseigner |
| D05 | Robot/Joueur/Vue/ZIA | catégories visibles, uniquement actions natives et candidats marqués, aperçu réel en priorité | à renseigner |
| D06 | Modules | copie indépendante/remappage explicite avant définition partagée | à renseigner |
| D07 | Feuilles | fermer/supprimer présentation sans détruire logique ; organisation sauvegardée dans données auteur après validation schéma | à renseigner |
| D08 | Focus | préserver stage natif en mode normal ; Focus sur demande, restitution des panneaux | à renseigner |

Répondre ACCEPTÉ / À MODIFIER / REFUSÉ pour chacun, commentaire et alternative si nécessaire. Une absence de réponse = en attente. L'approbation de cette cible ne vaut pas PASS moteur ni qualification matérielle.

## Exercices représentatifs
Ouvrir les prototypes [O02a](prototypes/AGIR-Automatiser-O02.html), [O02b](prototypes/AGIR-Automatiser-O02b.html), [O02c](prototypes/AGIR-Automatiser-O02c.html) localement. Les modes étude des maquettes peuvent réinitialiser leurs fixtures ; exporter les essais avant recharge. Les prototypes n'utilisent pas un document Room. Ne pas comparer durées entre interfaces si la tâche ne dispose pas des mêmes opérations.
| Tâche | Point de départ et résultat | Maquette / preuve attendue |
|---|---|---|
| A1 | objet non sélectionné → trouver bouton et faire ouvrir porte durablement, relâcher | O02b ; compter recherche/sélection, intention, édition, simulation séparément |
| A2 | plaque non sélectionnée → ouvrir tant que présente, fermer au départ | O02b ; vérifier distinction Quand/Tant que |
| A3 | depuis code et présence, obtenir condition ET, localiser le voyant de l'autre pièce et revenir | O02b/c ; mesurer chaque phase sur fixture correspondante, pas comparer durées si différente |
| A4 | choisir capsule chargée → zoom, restitution caméra, instruction | O02b ; vérifier ordre et compréhension des commandes |
| A5 | ZIA réagit au temps <15 s, stat absente ne doit pas déclencher dans maquette | O02b ; distinguer hypothèse de cible et comportement natif |
| A6 | sélectionner comparateur et ET, regrouper, voir 2 entrées/1 sortie fan-out, ouvrir, revenir, dégrouper | O02c ; aucun lien perdu, cadrage restitué |
| A7 | ajouter un bloc depuis une sortie et remplacer une connexion occupée, annuler puis confirmer, couper une branche | O02c ; raison, aperçu et autres branches intactes |
| A8 | copier groupe vers destination libre et choisir sources, vérifier indépendance de deux mémoires | O02c ; pas de référence cachée au modèle |
| A9 | lire 5 étapes, modifier timeout d'une étape, dérouler cycle, provoquer défaut et consulter chronogramme | O02c ; compréhension en une vue, réarmement |
| A10 | fermer/réouvrir feuille, utiliser Focus, revenir au contexte et inspecter une dépendance | O02b/c ; pas d'édition perdue ni de zoom réinitialisé hors périmètre de la maquette |
A1–A10 servent à la revue ergonomique, pas à l'exécution native. Refaire dans vrai Lab pour les comportements disponibles, marquer non comparable si fonctionnalité absente. Tests de maquette O02c rejoués, aucun de ces exercices n'a été exécuté par un auteur humain dans O02d.

## Fiche de résultat
Pour chaque exercice : auteur/testeur (ou identifiant anonyme), prototype/commit, résolution, navigateur, variante et ordre, entraînement ou mesure, contexte de départ, succès sans aide (oui/non), gestes significatifs, clics physiques, secondes, erreurs, hésitations, scrolls, retours, changements d'atelier, blocage ou commentaire, préférence. Noter les défauts de découverte et pas seulement le nombre de gestes. Alterner ordre A/B, une tâche d'entraînement séparée ; même données et source non préparée pour comparer. Éviter de demander de mémoriser le résultat d'une variante pour la suivante.
 
## Gate
G2 n'est validé qu'après retour explicite sur les choix structurants et tâches réalisées, ou décision documentée de différer certaines tâches avec réserve. Pas de résultat auteur inféré des tests Chromium. G0/G1 doivent être traités séparément. Après revue, mettre à jour 02/03/05/06, décisions, preuves et périmètre O03 ; aucun lancement automatique du code.

## Passation technique — 2026-12-15
L'auteur demande de préparer un lancement Codex et de réutiliser l'étude pour choisir la meilleure solution. D01–D08 sont donc recommandées comme valeurs de référence dans [07-passation-codex.md](07-passation-codex.md). Le prompt à transmettre délègue les choix réversibles et propose la qualification par tranche. Les huit lignes ci-dessus restent sans réponse individuelle ; aucun résultat de tâche A1–A10 ni validation G2 humaine n'est inventé. Codex devra adapter la cible au code réel, documenter les écarts et conserver les gates et preuves.
