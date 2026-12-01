# ADR 0015 — Sons synthétisés par type de mécanisme

Date : 2026-12-01. Statut : accepté.

## Contexte

AGI-R n’avait aucun son. Rien ne confirmait qu’un interrupteur avait été actionné, qu’une porte s’ouvrait ou qu’une réponse était refusée. Les anciens PC passent en premier (docs/03) : pas de fichier audio à télécharger ni de bibliothèque. Les règles de dépôt excluent aussi toute logique propre à une salle.

## Décision

1. **Sons synthétisés** par l’API Web Audio (`src/audio/sound-player.ts`) : douze sons courts, faits d’un ou deux sons d’oscillateur ou d’un bruit filtré. Le bruit est pseudo-aléatoire à graine fixe : le même son à chaque fois. Le contexte audio est créé au premier son, après un geste du joueur, et fermé avec la session. Sans Web Audio, ou si le navigateur refuse le contexte, le jeu reste silencieux.
2. **Choix par type de mécanisme**, jamais par salle (`src/audio/cues.ts`, pur et testé).
   - Signaux : commandes (clic), portes et coulisses (ouverture ou fermeture), sorties déverrouillées, terminaux et console validés, plaques (choc), socles (insertion), ascenseurs, détecteurs et capteurs, lampes de salle.
   - Résultats d’actions : mauvaise réponse, bloc poussé, module ramassé, pince bloquée.
   - Photo du robot (obturateur).
   - Les portes logiques, minuteries, mémoires et séquences restent muettes : elles suivent ce qu’on a entendu.
3. **Réglage « Sons »** dans Réglages (Player et Studio), actif par défaut et mémorisé par le navigateur (`agi-r-sound`). Deux sons identiques à moins de 120 ms d’intervalle n’en font qu’un. L’éditeur et le pilote automatique des benchmarks restent silencieux.

## Conséquences

Chaque action a un retour sonore sans aucun octet à télécharger. Le canvas expose `data-sound-cues` (nombre de sons et dernier son) pour les tests. Restent à faire : un réglage de volume, des sons d’ambiance par salle et des sons positionnés dans l’espace. Ce seraient des données de salle, à décider plus tard.
