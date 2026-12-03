# Modal « Réglages du niveau » — audit de l'UI et proposition

Statut : décisions du concepteur prises le 2026-12-02 (§ 8) ; implémentation : voir [STATUS](STATUS.md). Audit sur `cffdd00` (2026-12-02).
Contrats en vigueur, que ce document ne remplace pas : [30 Paramètres du niveau](30-parametres-niveau.md), [31 Ghost Protocol](31-ghost-protocol.md), [14 Chargement adaptatif](14-adaptive-loading.md) (§ 8 et TR-01), [20 AGI-R Studio](20-agir-studio.md).

Demande du concepteur : réunir dans **un seul bouton « Réglages niveau »** tous les réglages propres au niveau, hors construction, placement et apparence des objets. Le bouton ouvre un modal d'au moins ¾ de la page, en onglets : Général, Ambiance, Robot, Ghost Protocol, Browser Protocol, Écran de chargement. C'est le niveau que l'on teste puis que l'on exporte.

## 1. Ce qui existe aujourd'hui

### 1.1 Barre d'en-tête du Lab (`apps/studio-shell.ts`)

Charger · Exporter · Nouvelle scène · Plan · Éditer · **Niveau** · **Éclairage** · Aide · ⚙ Réglages.

### 1.2 Où se trouvent les réglages du niveau

| Réglage | Emplacement actuel | Code |
|---|---|---|
| Titre de la salle | **Nulle part dans le Lab** (JSON ou plan 2D seulement) | — |
| Identifiant | Nulle part (lecture JSON) | — |
| Taille (salle fermée) | Inspecteur sans sélection, section « Niveau » | `object-panel.ts` `roomSection` |
| Départ du robot | Inspecteur (bouton « Placer le départ du robot ») et ligne Robot de l'arborescence | `tools.arm('spawn')` |
| Structure (plan d'étage) | Inspecteur (lien) et bouton « Plan » de la barre | `floorPlan.open()` |
| Style de salle | Inspecteur | `applyRoomStyle` |
| Ambiance (ciel/sol, soleils d'ambiance, soleil à ombre, contact, reflets) | **Deux fois** : inspecteur et panneau flottant « Éclairage » | `ambienceControls` monté deux fois |
| Vue en édition (travail / toutes lampes / départ) | Panneau « Éclairage » | `EditLight` (outil éditeur) |
| Ombres par profil (Eco / Normal / Qualité) | Panneau « Éclairage » | `shadowSummary` |
| Liste des lumières de la salle | Panneau « Éclairage » | `lightRow` |
| Batterie | Inspecteur : activée + capacité **seulement** | `room.battery` (les 5 consommations du schéma ne sont pas éditables) |
| Capacités du robot (8) | Inspecteur, bloc `data-level-capabilities` | `room.settings.capabilities` |
| Ghost Protocol du niveau | Inspecteur, bloc `data-level-ghost` | `room.settings.ghostProtocol` |
| Anciens codes d'un terminal | Inspecteur du terminal | `terminal.ghost` (reste là : c'est un objet) |
| Messages de chargement | **Globaux au jeu**, non éditables | `content/boot-transmissions.json` |
| Messages console / cookies | **N'existent pas** (aucun `console.*` dans `src/`) | — |
| Objectifs et validation technique | Panneau Tests, « Validation technique » | `sandbox-checks.ts` |
| Export JSON / avec images | **Deux fois** : bouton Exporter et panneau Tests › Fichiers | `room-bundle.ts` |
| Préférences du joueur (profil, chargement, modèle du robot, mesures, sons) | ⚙ Réglages | locales au navigateur, hors Room |

### 1.3 Défauts constatés

1. **« Niveau » n'ouvre pas de panneau** : il désélectionne tout et fait défiler l'inspecteur. Le moindre clic dans la vue remplace la section par l'objet cliqué. La section est une longue colonne de 280 px (taille, départ, structure, style, 13 contrôles d'ambiance, batterie, 8 capacités, Ghost) sans repère.
2. **Ambiance en double** (inspecteur et Éclairage) : même fonction, mais deux endroits à expliquer et deux montages à garder synchrones.
3. **Champs du schéma sans interface** : titre, consommations de batterie (`perMetre`, `perRadian`, `lampPerSecond`, `perAction`, `idlePerSecond`).
4. **Capacités sans état effectif** : docs/30 § 2 demande « état effectif et raison du blocage » et les avertissements (disquette `disk` sans disquette qui l'accorde, sans console). Rien n'est affiché (LS-4 non fait).
5. **Export en double** et sans contrôle préalable : on peut exporter un niveau qui a des avertissements sans les voir.
6. Le bouton « Éclairage » mélange un réglage du niveau (ambiance) et l'édition d'objets placés (les sources lumineuses).

## 2. Organisation proposée

### 2.1 Barre d'en-tête

Charger · Exporter · Nouvelle scène · Plan · Éditer · **Réglages niveau** · Aide · ⚙ Réglages

- « Niveau » devient **« Réglages niveau »** (icône engrenage + plan, libellé explicite, pour ne pas confondre avec ⚙ Réglages, qui garde les préférences du joueur).
- Le bouton **« Éclairage » quitte la barre**. Le panneau flottant des sources lumineuses reste (il a besoin de la vue et de la sélection) et s'ouvre depuis l'onglet Ambiance (« Sources lumineuses de la salle… »). Il ne contient plus le bloc d'ambiance : une seule implémentation par réglage. Chaque lampe reste aussi un objet de l'arborescence, réglé dans l'inspecteur.
- Les lignes « Ciel et sol », « Soleils d'ambiance » et « Soleil à ombre portée » de l'arborescence (`LIGHT_PARTS`) ouvrent le modal sur l'onglet Ambiance, à la bonne partie (aujourd'hui, `focusLight` fait défiler l'inspecteur).
- L'inspecteur sans sélection ne montre plus la section « Niveau » : un court résumé (titre, taille, nombre d'objets) et un bouton « Réglages niveau… ».
- Le bouton reste réservé à l'édition (`data-edit-only`), comme aujourd'hui.

### 2.2 Le modal

```
┌──────────────────────────────── Réglages du niveau — « Archives fictives » ─────┐
│ Général │ Ambiance │ Robot │ Ghost Protocol │ Browser Protocol │ Chargement │ ✓ 2 │
├──────────────────────────────────────────────────────────────────────────────────┤
│                                                                                  │
│   contenu de l'onglet (deux colonnes au-delà de 1100 px, une seule en dessous)   │
│                                                                                  │
├──────────────────────────────────────────────────────────────────────────────────┤
│ ⚠ 2 avertissements        [Aperçu dans la vue]   [Tester le niveau] [Exporter ▾] │
└──────────────────────────────────────────────────────────────────────────────────┘
```

- `<dialog>` natif avec `showModal()`, `min(92vw, 1280px)` × `min(88vh, 900px)`, au moins 75 % de la page ; plein écran sous 900 px de large. Échap ferme, focus piégé par le navigateur, onglets en `role="tablist"` avec flèches clavier, dernier onglet ouvert retenu par navigateur (commodité, try/catch).
- **Aucun bouton « Appliquer »** : chaque changement passe par `editor.commit` comme aujourd'hui (validation zod, une étape d'annulation, brouillon). `Ctrl+Z` / `Ctrl+Y` fonctionnent dans le modal. Les curseurs d'ambiance prévisualisent en direct (`previewLighting`) et enregistrent au relâchement.
- **« Aperçu dans la vue »** réduit le modal en un bandeau en bas de l'écran tant qu'on maintient le bouton (ou bascule), pour juger l'ambiance sur la vue 3D que le modal recouvre. Pas de rendu supplémentaire : la vue ne se redessine qu'à l'aperçu, comme aujourd'hui.
- **Pied du modal** : nombre d'erreurs et d'avertissements (onglet « ✓ Vérification », § 3.7), « Tester le niveau » (ferme le modal et passe en jeu sur le document validé, même runtime), « Exporter » (JSON ou avec images) qui affiche d'abord les avertissements s'il y en a, sans bloquer.
- Module chargé à la demande au premier clic (`import()`), sans Three.js : le plan 2D (`studio.ts`) pourra l'ouvrir plus tard. Aucun coût au démarrage ni par image.

## 2 bis. Implémentation (2026-12-02)

RM-1, RM-2 (sans manifeste de campagne), LD-1 et BP-1 sont implémentés et testés : [ADR 0038](adr/0038-reglages-niveau-en-modal.md), [STATUS](STATUS.md). Écarts avec la proposition ci-dessous :

- Général : pas de départ du robot (décision 5), pas d'objectifs de la scène (ils restent dans Tests › Validation technique).
- Ambiance : pas de préréglages d'ambiance (le style de salle de l'onglet Général règle déjà la lumière).
- Robot : l'état affiché est l'état au départ dans la salle seule (sans campagne ni capacités déjà acquises).
- Robot (2026-12-02, schéma v17) : sous les capacités, « Réactions d'inactivité » (activées, délai de 10 à 120 s, 30 s par défaut) règle l'attente et le vertige du robot ([docs/36](36-animations-robot.md), [ADR 0043](adr/0043-humeurs-du-robot.md)).
- Ghost Protocol : pas d'export des archives fictives (GP-3 restant).
- Browser Protocol : déclencheurs `enter` et `signal` seulement.
- Scène Lab de référence : « Archives fictives : journaux du navigateur » (`browser-logs`).

## 3. Contenu des onglets

Légende : **E** existe déjà (déplacé), **UI** champ du schéma sans interface aujourd'hui, **N** nouveau champ de schéma (migration v14), **C** donnée calculée, non stockée.

### 3.1 Général

| Contenu | Origine |
|---|---|
| Titre du niveau (1–80 caractères) | UI |
| Identifiant stable, en lecture seule, bouton copier | UI |
| Taille (salle fermée) ou résumé du plan d'étage (pièces, portes) avec « Ouvrir le plan… » | E |
| Style de salle | E |
| Résumé : objets, mécanismes, liaisons, lumières, textures importées et leur poids | C |
| Objectifs de la scène (si la scène du Lab en déclare) | C, lu depuis `sandbox-objectives` ; lecture seule |

Pas de départ du robot dans cet onglet (décision du 2026-12-02) : le robot se place dans la scène comme un objet, en le sélectionnant (ligne Robot de l'arborescence). Pas de champ « description » ni « difficulté » tant qu'aucun écran ne les affiche (docs/30 § 2 : pas de nouveau champ sans usage).

### 3.2 Ambiance

| Contenu | Origine |
|---|---|
| Ciel et sol (intensité, couleurs), soleils d'ambiance, soleil à ombre (intensité, couleur, azimut, hauteur), ombres de contact, reflets | E (`ambienceControls`, monté une seule fois ici) |
| Ombres portées par profil Eco / Normal / Qualité, avec la lumière qui porte l'ombre fonctionnelle | E (`shadowSummary`) |
| Vue en édition : travail / toutes lampes / départ (outil d'éditeur, sans effet en jeu) | E |
| Bouton « Sources lumineuses de la salle… » : ouvre le panneau flottant (liste, sélection, réglages par lampe) | E |
| **Langage lumineux** (schéma v23, [docs/engine/24](engine/24-langage-lumineux.md)) : veilleuse des commandes (0 à 0,30, sans effet hors d'une salle sombre), clignotement d'un bouton temporisé, rappel des quatre couleurs proposées | `settings.lightLanguage` |
| Synchronisation avec `floorPlan.ambience` (niveau du plan) | Correctif docs/30 § 4 à vérifier : un changement d'ambiance ne doit pas être écrasé à la reconstruction du plan |

Aucun bouton « couper toutes les ombres » : l'ombre du spot fonctionnel est un indice (docs/30 § 4). Pas de réglage FPS ni résolution ici (préférences du joueur).

**Ajouts possibles sans nouveau moteur** : préréglages d'ambiance (« jour », « chambre obscure », « néon ») qui ne changent que `lighting`, en une seule étape d'annulation, comme le style de salle.
**À ne pas présenter tant que le moteur ne les a pas** : brouillard, particules, son d'ambiance du niveau, cycle jour/nuit.

### 3.3 Robot

| Contenu | Origine |
|---|---|
| 8 capacités (lampe, saut, appareil photo, projecteur, zoom, pince, mémoire photo, carnet) : Défaut / Dès le début / Par disquette / Désactivée | E |
| **État effectif** à côté de chaque capacité (« prête », « à installer », « interdite ») et origine de la valeur (niveau, campagne, moteur) | C (`capabilityStatus`) |
| Pour « Par disquette » : disquette(s) qui l'accordent dans la salle et console AGI-R qui l'accepte, avec « Sélectionner » ; avertissement si aucune | C (LS-4, docs/30 § 3 bis) |
| Batterie : activée, capacité | E |
| Batterie : consommation par mètre, par radian, par seconde de lampe, par action, au repos ; estimation « autonomie ≈ N mètres en ligne droite » | UI + C |

Les préférences « modèle du robot » (low poly / détaillé) restent dans ⚙ Réglages : c'est un choix du joueur, pas du niveau.

### 3.4 Ghost Protocol

| Contenu | Origine |
|---|---|
| Activer pour ce niveau, message par défaut | E |
| Tableau des terminaux : libellé, nombre de réponses réelles, nombre d'anciens codes, message propre, « Sélectionner » (ferme le modal, sélectionne le terminal) | E (liste textuelle aujourd'hui) + C |
| Aperçu de la réaction : saisir un code, voir « accepté / ancien code / incorrect » et le message qui s'afficherait, avec la même fonction de normalisation que le runtime | C |
| Avertissements : Ghost activé sans terminal configuré ; anciens codes dormants (niveau désactivé) | C (docs/30 § 7) |
| « Exporter les archives fictives… » (texte/JSON diégétique, jamais la salle complète ni les vraies réponses) | GP-3 restant (docs/31 § 5) |

Les anciens codes eux-mêmes restent dans l'inspecteur du terminal : ils appartiennent à l'objet.

### 3.5 Browser Protocol (nouveau, § 4)

Messages dans la console JavaScript du navigateur et cookies propres au niveau. Contrat détaillé au § 4 ; l'onglet n'apparaît qu'une fois le lot BP-1 implémenté (docs/30 : pas de faux interrupteur).

### 3.6 Écran de chargement (nouveau, § 5)

Messages affichés pendant le chargement **de ce niveau**. Contrat au § 5.

### 3.7 Vérification (onglet calculé, proposé en plus des six)

Pas demandé, mais c'est le LS-4 de docs/30, et le modal sert à « tester puis exporter » : erreurs de schéma, avertissements de capacités, de Ghost, de Browser Protocol et de chargement, chacun avec un lien « Sélectionner » ou « Ouvrir le réglage ». Rien n'est stocké. Le compteur du pied de modal en est le résumé. On peut aussi le réduire à ce compteur et à une liste dans le pied si l'on veut garder six onglets.

### 3.8 Moteur & performances (ajouté par l'audit du moteur, schéma v20)

Huitième onglet, entre « Chargement » et « Vérification » : ce que le moteur fera du niveau dans chaque profil (lumières, cartes d'ombre, pire cas avec les projections, décor fusionné), trois politiques facultatives (`settings.engine` : bord doux des ombres, ombre de la lampe du robot, résolution adaptative) et les mesures de la vue en cours. Aucun de ces réglages ne change la logique d'une énigme. Détail : [docs/engine/15](engine/15-reglages-moteur-lab.md) ; décision : [ADR 0046](adr/0046-ombres-une-lecture-et-reglages-moteur.md).

### 3.9 Objectifs (schéma v21)

Avant-dernier onglet, juste avant « Vérification » : ce que le niveau résolu doit avoir montré. Chaque étape désigne un objet de la salle qui donne un signal et la valeur attendue (oui/non, ou un nombre avec sa tolérance) ; l'ordre est imposé ou libre ; une note dit ce qui reste à vérifier à l'œil. En essai, « Pourquoi ? » montre les étapes obtenues et explique celle qui est attendue. Un objectif n'ouvre rien : ce qui ouvre une porte reste dans le câblage. Format, règles et limites : [docs/engine/19](engine/19-objectifs-de-niveau.md).

## 4. Browser Protocol — proposition de contrat

### 4.1 Intention

Prolonger le Ghost Protocol hors du jeu : le complexe R-01 « parle » aussi dans les outils du navigateur. Un joueur curieux qui ouvre la console voit les journaux d'une ancienne installation ; un cookie `agi-r-…` porte une valeur diégétique. Fausses pistes, humour, lore, ou piste facultative.

### 4.2 Règles (alignées sur docs/31 § 1 et docs/14 TR-01)

- **Jamais nécessaire** pour finir un niveau de campagne : tout indice utile a un équivalent en jeu, sans outil de développement. Seule une salle de Lab dédiée peut en faire la mécanique principale, explicitement.
- **Écriture seule** au premier lot : le jeu écrit, il ne lit jamais la console ni les cookies. Rien ne change le World, la sauvegarde, le rejeu ni l'empreinte de salle.
- Données seulement : texte simple (`textContent` côté jeu, chaîne brute côté console), **styles choisis dans une liste fermée** (`terminal`, `warning`, `glitch`, `plain`). Pas de CSS libre : `%c` accepte `background:url(...)`, qui déclencherait une requête réseau depuis la console.
- Aucune requête, aucun tiers, aucune collecte, aucun identifiant du joueur, aucune détection des outils de développement, aucune instruction adressée à un assistant (pas d'injection de prompt).
- Cookies : préfixe `agi-r-`, `Path` = base du jeu (`/AGI-R/` en production, sinon tous les dépôts de `*.github.io` du même compte les recevraient), `SameSite=Strict`, `Secure` en HTTPS, durée bornée (session par défaut, 7 jours au plus), 4 cookies et 200 caractères au plus par niveau. Effacés par leur durée ou par le bouton « Effacer les cookies du jeu » du Studio (le Player n'a pas de « Nouvelle partie »). Ce sont des cookies de jeu, sans suivi ; une ligne dans l'Aide le dit.
- Zéro coût : aucun travail par image ; émission sur événements explicites, module importé seulement si le niveau en déclare.

### 4.3 Données proposées (v14, facultatif)

```json
{
  "settings": {
    "browserProtocol": {
      "console": [
        { "id": "boot-log", "on": { "type": "enter" }, "level": "info", "style": "terminal",
          "text": "[R-01/legacy] relais B2 : code de maintenance migré." },
        { "id": "after-door", "on": { "type": "signal", "entity": "gate", "value": true }, "level": "warn", "style": "glitch",
          "text": "Porte ouverte sans autorisation de l'ancien superviseur." }
      ],
      "cookies": [
        { "id": "maintenance", "on": { "type": "enter" }, "name": "agi-r-maintenance", "value": "R01-B2-ALPHA", "maxAgeDays": 1 }
      ]
    }
  }
}
```

- Déclencheurs bornés : `enter` (salle prête et jouable), `signal` (sortie booléenne d'une entité de la salle qui passe à la valeur indiquée, observée par la session, une seule fois par session). Références d'entité validées par le schéma. Le déclencheur `exit` (sortie par une route de campagne) n'est pas implémenté.
- `level` : `log`, `info`, `warn` (pas `error`, pour ne pas se confondre avec les vraies erreurs ni faire échouer les tests e2e qui surveillent la console).
- Un cookie qui contient un ancien code Ghost est le cas d'usage naturel : l'avertissement « valeur égale à une vraie réponse d'un terminal » est une **erreur** (même règle que l'intersection réel/leurre).

### 4.4 Onglet

Liste des messages et cookies avec déclencheur, aperçu du rendu stylé, « Émettre maintenant » (écrit réellement dans la console / pose le cookie de test), « Effacer les cookies du jeu », liste des cookies `agi-r-` présents. Avertissements : entité inconnue, cookie trop long, trop de cookies, valeur égale à une vraie réponse.

### 4.5 Plus tard, si le concepteur le décide

Lecture d'un cookie à l'entrée de salle (« modifier un cookie ouvre une trappe ») : la valeur lue devient une **action typée** journalisée au premier tick, pour garder le rejeu déterministe. Titre d'onglet du navigateur (`document.title`) comme troisième canal. Non proposés au premier lot.

## 5. Écran de chargement par niveau — proposition

### 5.1 Quand les messages du niveau s'affichent (décision du 2026-12-02)

Les messages du niveau s'affichent **dès le premier chargement du niveau par le joueur**, y compris au premier démarrage du jeu. L'écran V5 apparaît avant que la salle soit connue (catalogue global dans le chunk de démarrage), mais la session connaît la salle dès la construction du World, avant le premier rendu : elle transmet alors les messages du niveau à l'écran de chargement (`BootUpdate.level`), qui remplace la rotation en cours.

- Le premier message du niveau s'affiche **aussitôt**, sans le délai de 1,5 s de la carte compacte, à chaque chargement du niveau (premier démarrage, changement de scène, « Tester », transition de salle du Player). La carte étant peinte avant le travail lourd (ADR 0035), il est vu au moins une image.
- Aucun délai n'est ajouté pour le lire : un chargement très court ne le montre que brièvement. **Un message de chargement ne peut donc jamais être indispensable** (TR-01 : tout fragment nécessaire doit être consultable ailleurs, sans attendre ni recharger).

### 5.2 Données proposées (v14, facultatif)

```json
{
  "settings": {
    "loading": {
      "title": "Acquisition du secteur : archives",
      "mode": "mix",
      "transmissions": [
        { "id": "archives-01", "text": "Indexation des anciennes fiches de maintenance…" },
        { "id": "archives-02", "text": "Le relais B2 a été remplacé. Personne n'a prévenu les archives." }
      ]
    }
  }
}
```

- `title` : remplace l'étiquette « TRANSMISSION INTERNE · R-01 » pendant le chargement de ce niveau (statut réel conservé au-dessus, erreurs prioritaires).
- `mode` : `global` (défaut, comportement actuel), `mix` (messages du niveau en premier puis rotation globale), `level` (messages du niveau seulement).
- 1 à 12 textes de 160 caractères au plus (même limite que le catalogue global), identifiants uniques, texte brut.
- Aucun délai ajouté, aucune influence sur la progression, même minuteur (6 s, arrêt sur prêt, erreur, onglet masqué), `prefers-reduced-motion` respecté.

### 5.3 Onglet

Titre, mode, liste éditable (ajout, suppression, ordre), **aperçu de la carte compacte** et de l'écran V5 dans le modal (le même composant que `boot-screen.ts`, sans moteur), bouton « Prévisualiser un chargement » qui rejoue la carte 6 s sans recharger la scène. Les fragments d'énigme conditionnels (TR-01b–d : catégorie `secret`, conditions, terminal d'archives) restent un lot séparé et apparaîtront ici seulement quand ils existeront.

## 6. Contrat de données récapitulatif

Tout reste dans le document Room, bloc `settings` (pas de fichier à part), absent = comportement actuel, empreinte des anciennes salles inchangée :

| Clé | Version | Lot |
|---|---|---|
| `settings.capabilities` | v12 | existe |
| `settings.ghostProtocol` | v13 | existe |
| `settings.browserProtocol` | v14 | BP-1 |
| `settings.loading` | v14 | LD-1 |

Une seule migration v13 → v14 (identité, champs facultatifs), `room-json-schema.ts` et `room-bundle.ts` mis à jour, tests d'aller-retour.

## 7. Lots proposés

| Lot | Contenu | Critères d'acceptation |
|---|---|---|
| **RM-1** Modal | Bouton « Réglages niveau », modal à onglets Général / Ambiance / Robot / Ghost Protocol, contenu **existant déplacé** (aucun nouveau champ). Titre et consommations de batterie éditables (champs déjà au schéma). Retrait du bouton Éclairage de la barre, ambiance retirée du panneau flottant et de l'inspecteur. Pied : Tester, Exporter. | Annuler/rétablir dans le modal ; brouillon ; e2e `capabilities.spec.ts` et `ghost-protocol.spec.ts` adaptés au modal ; nouveau e2e : ouvrir, changer d'onglet au clavier, modifier l'ambiance, annuler, tester, exporter ; aucun coût au démarrage du Lab (module à la demande, mesuré). |
| **RM-2** Vérification | État effectif des capacités, avertissements LS-4, onglet ou pied « Vérification », aperçu de réaction Ghost. | Tests unitaires de `validateLevelSettings` (pure) ; e2e « Sélectionner » depuis un avertissement. |
| **LD-1** Chargement | `settings.loading`, messages du niveau dès son premier chargement, onglet avec aperçu. | Catalogue global inchangé sans `settings.loading` ; aucun délai ajouté (mesuré) ; minuteurs arrêtés ; mouvement réduit ; e2e Lab changement de scène. |
| **BP-1** Browser Protocol | `settings.browserProtocol` en écriture seule (console + cookies), onglet, effacement à la nouvelle partie. Scène Lab « Archives fictives : journaux du navigateur ». | Zéro requête ajoutée ; aucun cookie hors `Path` du jeu ; aucun `console.error` ; rejeu et sauvegarde identiques avec et sans le bloc ; erreur si une valeur égale une vraie réponse. |
| **GP-3** fin | Export des archives fictives depuis l'onglet Ghost. | Docs/31 § 5. |

Ordre conseillé : RM-1 (sans nouveau schéma, gain immédiat), RM-2, puis LD-1 et BP-1 (indépendants, une seule migration v14 commune si livrés ensemble).

## 8. Décisions du concepteur (2026-12-02)

1. **Bouton « Éclairage » retiré de l'en-tête** : les sources lumineuses s'ouvrent depuis l'onglet Ambiance.
2. **Onglet « Vérification »** (erreurs et avertissements) en plus des six.
3. **Browser Protocol en écriture seule** au premier lot (§ 4.5 écarté pour l'instant).
4. **Messages de chargement du niveau affichés dès le premier chargement du niveau par le joueur** (§ 5.1).
5. **Pas d'ajout côté robot** : ni orientation ni lampe au départ ; le départ du robot ne figure pas dans l'onglet Général, le robot se place dans la scène comme un objet.
