# HEBERGER-1 : jeu prêt à héberger (2026-12-24)

Demande de greg : un .zip complet à déposer dans n'importe quel dossier, et une ligne à coller. Détail : docs/184, ADR 0256.

## Fait
- « Assembler le jeu » : « Exporter le jeu (.zip) » avec le moteur, « Niveaux seuls (.zip) », ligne à coller et « Copier ».
- Le moteur exporté ne porte que les fichiers que les niveaux utilisent.
- Jeu construit en adresses relatives ; sauvegardes à part pour chaque dossier exporté.
- Dans la page d'un autre site : les touches du jeu ne la font plus défiler, choix du plein écran lisible sur téléphone, « Ouvrir le jeu en grand » sur iPhone.
- Stockage refusé : les redémarrages restent connus jusqu'à la fermeture de la page.

## Mesures
- .zip : N1 2,2 Mo (62 fichiers de moteur), Complexe environ 3 Mo (144) ; moteur entier 6,3 Mo (288).
- Démarrage du jeu : 430,1 ko gz et 25,7 ko de Neural Boot.

## Où tester
- Lab › Exporter › Assembler le jeu… › « Ajouter la salle en cours », puis « Exporter le jeu ».

## Tests
- Entiers : typecheck, lint, tests unitaires. Ciblés : `jeu-heberge`, `campaign`, `game-entry`, `touch-controls`, `neural-boot`. La suite navigateur complète est jouée par la CI de la PR.

## Reste
- Non essayés : Safari, Firefox, vrais téléphones.
