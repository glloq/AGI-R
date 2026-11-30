# Validation technique dans le Sandbox

Ouvrir [Prototype Sandbox](https://glloq.github.io/AGI-R/?page=sandbox), choisir une scène puis ouvrir **Validation technique**. Les 23 scènes du catalogue ont des objectifs. La matrice se filtre par texte ou famille et permet de passer directement d’une scène à l’autre.

## Effectuer un essai

1. Sélectionner le profil graphique et suivre la consigne de la scène.
2. Observer les étapes logiques. Le Sandbox relève les valeurs booléennes et les angles directement dans les événements du moteur. Il attend les états dans l’ordre prévu et conserve les impulsions déjà observées. La tolérance des comparaisons d’angle est de 0,001 rad.
3. Pour les contrôles visuels ou physiques affichés, cocher **Contrôle visuel confirmé** après observation. Signaler un échec et noter l’écart lorsque le comportement diffère de l’attendu.
4. Réinitialiser la scène pour repartir de ses données initiales. La matrice conserve le dernier essai renseigné de chaque scène pendant la visite. Exporter le rapport JSON avant de quitter le Sandbox ou de recharger la page.

Le rapport versionné liste les scènes, les critères attendus, les valeurs constatées, les profils graphiques utilisés, le dernier modèle du robot observé et les notes. Un essai sur plusieurs profils porte la liste de ces profils. Pour attribuer un résultat à un seul profil, le choisir puis réinitialiser la scène avant l’essai.

## Pause et édition

**Pause simulation** gèle le temps logique. **Avancer d’un tick** exécute un seul pas à 30 Hz. La reprise ignore la durée passée en pause. Le rendu garde sa cadence plafonnée.

**Ouvrir la scène dans Studio** transmet la définition JSON initiale au Studio de création. Les valeurs constatées pendant l’essai restent dans le rapport. Les positions et signaux d’exécution ne sont pas importés dans l’éditeur.

## Périmètre des vérifications

| Famille | Vérification |
|---|---|
| Portes, contact et inventaire | Scènes Interrupteur, Module, Plaque, Bloc et Deux modules. Les signaux sont relevés automatiquement. Le passage physique, les retraits et la duplication se contrôlent selon la consigne. |
| Logique, mémoire et temps | Scènes Temporisation, Mémoire, Séquence, Minuterie, Terminal et Alignement. Les étapes enregistrent les activations, retours et reprises utiles à chaque banc. |
| Transmission mécanique | Scènes Manivelle, Coulisse et Levier. La suite d’angles ou de signaux est relevée, et les mouvements visuels indiqués restent à confirmer. |
| Optique, photo et pince | Scènes Réflexion, Obturateur, Filtre, Miroir vertical, Indice photo, Moiré, Chiffre masqué et Pince. L’activation des lecteurs ou des détecteurs est observée automatiquement. La lisibilité, la prise et les effets de projection sont contrôlés manuellement. |
| Pilotage, démarrage et WebGL | Les tests moteur couvrent les collisions. Chromium vérifie le braquage combiné, le modèle léger, la perte et la restauration du contexte. |
| Studio et Blender | La suite Chromium vérifie la construction et l’essai séparé. L’aller-retour avec Blender est exercé lorsque son exécutable est disponible. |
| Cadence, chargement et machines cibles | Utiliser le [protocole B07](11-beta.md#mesurer-le-chargement-b07) et le [contrat de performance](03-performance.md). Les objectifs de scène constatent un résultat de jeu. La qualification matérielle repose sur des mesures distinctes. |

L’objectif ne commande aucun mécanisme. Les observateurs sont propres au Sandbox et sont retirés lors d’un changement de scène ou de route.


La [spécification Sandbox](15-sandbox-objectives.md) contient les lots SB‑01 à SB‑10. Ce passage couvre la matrice des scènes existantes, la pause, le pas manuel et le transfert de la définition initiale vers Studio. La file d’actions pour rejeu, le chargement à la demande des données de scène, l’éditeur commun, la projection multiface, les lumières et la qualification matérielle restent dans les lots suivants.
