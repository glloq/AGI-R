# 2026-12-23 — Catalogue MIDI : stress en boucle

Branche MIDISONS. Validation artistique par greg des 42 jingles du lot RX-2 consignée au commit 4570a3352cde7615bf751933a8bbff08fa61a861. Six nouvelles boucles proposées (51 410 octets MIDI), 49 à 83 secondes, quatre pistes ; total 138 entrées, 59 boucles, 79 signaux, 198727 octets MIDI. Catalogue hors runtime et bundle, aucun audio binaire PCM, aucune modification du moteur.

## Vérification
- Génération et réimport des six SMF à 48 ticks/temps, contrôle tempo, nombre de notes, nombre de pistes et durée ; validation des scores natifs par le schéma music extrait de l’ancienne préécoute.
- Contrôle PCM mono approximatif et modèle de limite de voix : 0 coupure de note tenue en profil normal ; en Éco 2, 6, 3 coupures anticipées simulées respectivement pour Compteur rouge, Cadence sous contrainte et Protocole de fuite. Les queues de relâchement restent susceptibles d'être coupées par la limite de voix. Voir validation.json. Pas de test audio/FPS réel.
- Vérification syntaxique JS et initialisation du HTML par DOM simulé ; 6 cartes/24 contrôles de chapitre. Le navigateur réel n'a pas été testé. Tests jeu/build non lancés, seuls les fichiers de catalogue hors bundle sont concernés.

## Suite
Faire écouter les six propositions, valider le raccord de boucle et le profil Éco ; ajuster les choix artistiques. Ne pas fusionner main sans qualification.
