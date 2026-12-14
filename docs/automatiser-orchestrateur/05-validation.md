# 05 — Validation, scénarios et mesures
Révision 0.1. Tous les tests cibles restent à exécuter. Ne pas marquer PASS sans preuve sur commit identifié.

## Scénarios de référence
| ID | Situation | Assertions minimales |
|---|---|---|
| S01 | Bouton ouvre une porte | réaction ponctuelle, maintien et fermeture intentionnelle ; undo |
| S02 | Plaque maintient porte ouverte | lien d'état, retour à faux, conflit de commande refusé |
| S03 | Capsule R-01 | batterie/charge, caméra, prise de main, HUD ; restitution après interruption |
| S04 | Connexion ZIA | proximité, disquette, dialogue, message unique ; ressource absente signalée |
| S05 | Tutoriel zoom | capacité débloquée, restriction locale, action observée ; progression valide |
| S06 | Formes | solution directe vs tri classique, compteurs, tentatives, réactions adaptées |
| S07 | Optique | laser, couleur, motif/photo ; indice essentiel intact sur tous profils |
| S08 | Cycle manutention | vérin, pince, capteur, convoyeur, fin ; timeout et réarmement |
| S09 | AGV et transport | destination, arrivée, interruption et reprise selon support réel |
| S10 | Maintenance | défaut simulé, acquittement, retour état défini |
| S11 | Cinématique | parallèle et attente, son, caméra, verrou commandes, restitution |
| S12 | Réaction conditionnelle ZIA | seuils de temps, erreurs, variantes déterministes |
| S13 | Fin de niveau | objectifs, récompenses, effets, sauvegarde et reprise sans double déclenchement |
| S14 | Modules et signaux distants | ports externes, remappage, deux instances indépendantes, renommage/suppression |
| S15 | Anciennes scènes | fixtures issues du dépôt ; comportement inchangé et export compatible |
| S16 | Gestion de conflits | deux écritures, référence supprimée, boucle instantanée, action annulée |
| S17 | Navigation et persistance | feuille fermée ≠ supprimée ; restauration zoom, selection, undo, fichiers |
| S18 | Test isolé | banc simulé sans mutation édition, reset, forçage annulé, rejeu déterministe |

Les scénarios peuvent être décomposés ; un besoin non disponible en natif est À DÉVELOPPER ou NON SUPPORTÉ, pas PASS.

## Matrice de preuves à compléter
Chaque résultat : ID, lot, SHA commit, fixture/scène, navigateur/profil/résolution, préconditions, commande de test, résultat attendu/réel, capture/log, PASS/FAIL/BLOQUÉ/NON EXÉCUTÉ, correction, date. Séparer preuves unitaires, intégration, navigateur, essai humain et matériel.

## UX
Mesurer les tâches du document 03 sur les mêmes fixtures et résolutions avant/après : gestes significatifs, durée, erreurs, scrolls, changements d'atelier, réussite sans aide ; consigner le protocole. Cibles ajustables après baseline. Pas de qualification auteur sans essai réel.

## Technique
Vérifier typage TS, tests unitaires existants, tests E2E des ateliers concernés, chargement/édition/export des anciennes scènes, migration et données inconnues, fonctionnement offline, sauvegarde native, annulation et restauration. Utiliser les scripts existants après vérification de package.json. Éviter les doublons de données et de moteurs.

## Performance
Contrat officiel [03](../03-performance.md) : 20 FPS nominal, max 30, simulation 30 Hz, DPR ≤1, anciens PC 4–8 Go. Ne pas modifier sans accord. Mesurer séparément :
- éditeur : temps d'ouverture, pan/zoom, sélection, création, recherche, latence p50/p95, DOM et mémoire après ouverture/fermeture répétée ;
- runtime : coût CPU logique par pas, dispatch par événement, nombre de circuits actifs, échéances, charge inactive, mémoire et taille export avant/après (brut, gzip et artefact joueur si disponible).
- campagnes comparables : fixture petite/moyenne/grande (proposer 50/250/1000 nœuds, ajuster après inventaire), idle et rafale ; même seed, machine, navigateur, profil, commit et résolution. Budget logique initial à décider après baseline, pas de chiffre inventé.
- respect du protocole B01–B06 de docs/03 pour qualification matérielle : 10 s chauffe + 120 s mesure, 3 runs, GPU/CPU/pilote. CI logiciel ne qualifie pas le matériel. Aucune régression significative sans explication et accord.
- l'export joueur n'embarque pas le DOM/graphique du Lab, captures, historique ou outils de simulation. N'éliminer aucune logique nécessaire sous prétexte d'optimisation.

## Critères finaux
Aucun échec bloquant non résolu ; tous les besoins retenus reliés à une preuve ; docs UI/UX révisées ; état réel des ports et limites explicites ; aucun changement non documenté du contrat natif ; PR révisable. Qualification matérielle et validation humaine non obtenues restent signalées.
