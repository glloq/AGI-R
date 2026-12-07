# ADR 0104 — Assembler le jeu dans le Studio

Date : 2026-12-07. Statut : accepté, implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel. Lot G3 de docs/52 (« Exporter le jeu » dans le Studio). Suite de l'ADR 0103.

## Contexte

Le paquet de jeu (ADR 0103) existe : `campaign.json` plus un fichier par niveau, lu par la page du jeu. Mais seul `npm run game:package` l'écrivait, à partir de la campagne écrite en TypeScript. Le Studio exportait des salles une par une, sans moyen de dire :
- quels niveaux forment le jeu, et dans quel ordre ;
- dans quelle salle la visite commence ;
- où mène chaque sortie, et où l'on arrive ;
- ce qui termine le jeu.

Le créateur ne pouvait donc pas produire un jeu sans passer par du code, ce que l'ADR 0101 exclut (« c'est le créateur du niveau qui exporte »).

## Décision

### Le brouillon de campagne (`content/campaign-draft.ts`)

Un `CampaignDraft` dit tout ce que dit le manifeste de campagne, avec les niveaux eux-mêmes (salle, images et modèles importés) au lieu de leurs identifiants. Ses opérations sont pures et testées : `addLevel` (remplace un niveau du même identifiant, garde ses liaisons encore valides), `removeLevel` (retire aussi les liaisons vers et depuis le niveau), `moveLevel`, `setRoute` (l'arrivée est par défaut le point de départ de la salle de destination), `draftManifest` (le schéma du manifeste).

`compileDraft` produit le paquet avec les mêmes fonctions que les autres exports :
1. chaque niveau par « Exporter pour le jeu » (`gameLevel`, ADR 0097–0098) ;
2. ses images réduites pour le jeu (`gameImage`, ADR 0099), signalées dans le compte rendu ;
3. `levelFile` (`.agir` s'il emporte des ressources, ADR 0100 ; `.json` sinon), les modèles livrés avec AGI-R laissés de côté ;
4. `packGame` (ADR 0103) pour le manifeste.

`draftFromPackage` relit un paquet existant avec le lecteur du Studio (`readRoom`, avec migrations) : un ancien paquet se rouvre, se met à jour et se réexporte.

### Un seul fichier à publier : un ZIP sans compression (`content/zip.ts`)

Le navigateur ne télécharge qu'un fichier à la fois, et le paquet en compte plusieurs. L'export écrit donc un `.zip` : décompressé dans le dossier `game/` du site, c'est le jeu.

- **Sans compression** (méthode « stored ») : les niveaux sont de petits JSON, les images déjà compressées (WebP), et le serveur compresse à l'envoi. Aucune dépendance, environ 140 lignes.
- **Déterministe** : date fixe (1980-01-01), ordre des fichiers donné. Le même jeu donne les mêmes octets.
- **Lecture prudente** : 256 entrées et 256 Mo au plus, noms limités à `[A-Za-z0-9._/-]` sans `..`, chaque taille, position et CRC vérifié avant usage. Une archive compressée ou chiffrée est refusée avec « enregistrez l'archive sans compression ».

### La fenêtre « Assembler le jeu » (`apps/campaign-dialog.ts`)

Elle s'ouvre depuis « Exporter », se charge à la demande, et a son propre CSS : rien de tout cela n'atteint le jeu (test d'architecture).

- **Sources** : la salle en cours (avec ses textures et modèles importés, lus comme pour « Exporter le niveau ») ; des fichiers de niveau ; un jeu exporté (`.zip`) ; le jeu publié par le site.
- **Réglages** : titre (d'où vient l'identifiant des sauvegardes), ordre, salle de départ, destination et arrivée de chaque sortie, objectif de fin (salle, objet actif, message).
- **Vérification** : à chaque changement, le Studio construit la visite comme le jeu la démarrera (`new Journey`). Il affiche « ✓ Jeu prêt : … » ou « À corriger : … » ; tant que la visite ne tient pas, l'export est désactivé.
- **Compte rendu** : nombre de niveaux, poids, images réduites (lisibilité à vérifier), ressources absentes de ce navigateur (dessinées avec le motif de secours).

## Mesures

- Jeu publié (7 niveaux, 12 liaisons) : ZIP de **58 936 octets**. Rouvert et réexporté sans changement, il est **identique octet pour octet** à `public/game/` (test unitaire et test navigateur).
- Node, même machine : relire le paquet, 29 ms ; le compiler, 88 ms la première fois, puis 38 ms.
- Page du jeu : JavaScript initial de 482,1 à **482,4 ko gz**, sous le plafond de 483 ko. Ce n'est pas du code en plus : `Journey`, désormais partagé avec la fenêtre du Studio, est sorti par Rolldown dans son propre fichier (2,6 ko), et le découpage coûte 0,3 ko de compression. Page du Studio : 5,0 ko, inchangée.

## Tests

- `tests/campaign-draft.test.ts` :
  - ZIP aller-retour, déterministe, CRC de référence, refus ;
  - opérations du brouillon ;
  - le paquet publié se rouvre, se recompile à l'identique et se joue dans `Journey` ;
  - refus (manifeste absent, mauvais format, niveau absent).
- `tests/e2e/campaign.spec.ts` : depuis le Studio, ouvrir le jeu publié, exporter (identique à `public/game/`), ajouter la salle en cours, délier une sortie, retirer une salle, renommer, réexporter.
- `tests/architecture.test.ts` : le jeu n'atteint ni `campaign-draft`, ni `zip`, ni `campaign-dialog`.

## Limites

- Les niveaux sont vérifiés ensemble par `Journey`, mais rien ne simule une partie complète : qu'une salle soit réellement soluble reste à vérifier en jouant.
- Le brouillon n'est pas gardé entre deux visites du Studio : on le rouvre depuis son `.zip` ou depuis le jeu publié.
- `migratesFrom` (reprise d'anciennes sauvegardes) n'est pas modifiable dans la fenêtre ; il est conservé tel que le paquet ouvert le donne.
- Publier reste manuel : décompresser le ZIP dans `public/game/` (ou dans `game/` du site déjà construit). Le site lui-même n'est pas déployé par le Studio.
