# BLOCS-1 : blocs à paramètres (+1,8 ko gz avec GROUPES-1)

- Quoi : schéma (`params`, `with`, `{ param }`), copies des blocs à l'ouverture, contrôles et suivi en direct par bloc.
- Combien : 439,6 ko gz contre 437,8 avec VALEURS-1.
- Pourquoi pas à la demande : le schéma lit les copies pour vérifier un niveau, avant de l'ouvrir. L'interface et ses choix (`block-params.ts`, `block-words.ts`) restent dans le Lab.
- Sous la cible de 450 ko.
