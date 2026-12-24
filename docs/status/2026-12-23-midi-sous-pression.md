# 2026-12-23 — Catalogue MIDI : Sous pression

Branche MIDISONS. Validation artistique par greg des six boucles précédentes consignée au commit 32c84da70365037fba0d12a28d7ac2f717846f07. Huit nouvelles propositions (73 852 octets MIDI), 48 à 77 secondes, quatre pistes ; total 146 entrées, 67 boucles, 79 signaux ponctuels, 272579 octets MIDI. Catalogue hors runtime et bundle, aucun audio binaire PCM, aucune modification du moteur.

## Vérification
- Génération et réimport des huit SMF à 48 ticks/temps, contrôle tempo, nombre de notes, nombre de pistes et durée ; validation des scores natifs par le schéma music extrait de l’ancienne préécoute.
- Contrôle PCM mono approximatif et modèle de limite de voix : aucune coupure anticipée de note tenue en profil normal ; en Éco 5, 3, 2 et 2 coupures anticipées simulées respectivement pour Sur-régime, La Course des relais, Décompression critique et Déraillement général. Les queues de relâchement restent susceptibles d'être coupées par la limite de voix. Voir validation.json. Pas de test audio/FPS réel.
- Vérification syntaxique JS et initialisation du HTML par DOM simulé ; 8 cartes/35 contrôles de chapitre. Le navigateur réel n'a pas été testé. Tests jeu/build non lancés, seuls les fichiers de catalogue hors bundle sont concernés.

## Suite
Faire écouter les huit propositions, qualifier le raccord de boucle et le profil Éco en jeu ; ajuster les choix artistiques. Ne pas fusionner main sans qualification.
