# Browser Protocol — indices et réponses hors simulation

Statut : proposition de conception, non implémentée, 2026-12-02.
Périmètre : moteur commun, modal Niveau du Studio/Lab, Player, validation et tests. Pas de backend.
Références : [paramètres du niveau](30-parametres-niveau.md), [Ghost Protocol](31-ghost-protocol.md), [mécanismes](10-mecanismes.md), [contenu](06-content.md), [performances](03-performance.md), [Studio](20-agir-studio.md), [AGENTS](../AGENTS.md).

## 1. Intention

Permettre à l'auteur d'une énigme de faire apparaître un indice, un fragment de code ou une réponse dans le navigateur, volontairement hors de la scène 3D. Exemple : R-01 valide un montage optique et une donnée est transférée dans un cookie ; le joueur doit comprendre où chercher et saisir la valeur sur un terminal ordinaire.

Le Browser Protocol est indépendant du Ghost Protocol (leurres d'analyse), des capacités du robot, des préférences du joueur et de la sauvegarde. Il est désactivé par défaut ; aucune nouvelle interaction obligatoire pour les salles existantes.

MVP : création/remplacement d'un cookie texte, déclenchée par l'entrée dans la salle ou le front montant d'une sortie booléenne existante. Les autres supports sont des extensions, pas des fonctionnalités à présenter comme disponibles. La modification manuelle d'un cookie comme commande du jeu n'est pas requise au MVP.

## 2. Modal Niveau

Ajouter un onglet « Browser Protocol » au modal Niveau existant (édition uniquement), à côté du Ghost Protocol. Ne pas ajouter de panneau global concurrent, de réglage dans les préférences joueur ou d'entité 3D obligatoire.

- Interrupteur général « Activer le Browser Protocol », désactivé par défaut. Les règles restent éditables et conservées lorsqu'il est OFF.
- Liste compacte des transmissions : ajouter, dupliquer, supprimer, activer/désactiver, réordonner si nécessaire (identifiants stables, ordre d'exécution déterministe).
- Chaque règle affiche nom, support, déclencheur et état de validation. Déplier pour éditer ; masquer le contenu dans la liste pour éviter les spoilers auteur accidentels.
- Enregistrer via la transaction Room validée existante, Annuler ne change rien, un commit par validation du modal, compatible undo/redo et export/import. Ne jamais écrire dans le navigateur en éditant, en prévisualisant la géométrie ou en important un niveau.
- En mode Tester uniquement : journal auteur et bouton de nettoyage des données de test ; possibilité de sélectionner la source du signal dans la scène. Pas de journal ni d'affichage automatique du contenu dans le Player.

Champs proposés :

| Champ | Valeurs / comportement |
|---|---|
| Identifiant | stable et unique dans le niveau |
| Actif | booléen, vrai pour une nouvelle règle |
| Support | Cookie (seul au MVP) |
| Nom logique | 1–40 caractères ASCII A-Z a-z 0-9 _ - ; préfixe réel calculé |
| Valeur | texte UTF-8 fixe ; pas de JS, de HTML interprété ou de substitution arbitraire |
| Encodage | brut (échappement transport URI), hex UTF-8, ROT13 ASCII, inversion par points de code Unicode |
| Déclencheur | Entrée dans le niveau / front montant d'une sortie booléenne d'un mécanisme |
| Source | identifiant de l'entité + port de sortie selon le registre existant |
| Fréquence | une fois par visite / à chaque nouveau front (entrée : une fois par visite) |
| Durée | session ou durée en secondes (1–604800 ; défaut proposé : 86400) |
| Nettoyage | sortie de salle (défaut), reset de salle, ou expiration seule ; nouvelle partie et nettoyage des tests selon §5 |
| Aperçu | nom réel, valeur encodée, durée et chemin ; aperçu pur, aucune écriture |

Les encodeurs sont des mécaniques d'énigme et non du chiffrement. L'échappement URI est indépendant de l'encodage choisi. Afficher l'aperçu exact du texte stocké et avertir si des caractères apparaîtront sous forme %XX.

## 3. Contrat de données

Audit de main : src/content/room.ts possède le schéma v13, settings strict avec capabilities et ghostProtocol ; src/content/level-settings.ts est pur ; src/apps/sandbox-editor.ts détecte déjà les changements de settings pour reconstruire la vue. docs/30 décrit le modal Niveau et distingue les préférences du joueur. Le chemin précis du composant modal et ses callbacks doit être confirmé au début de l'implémentation.

Ajouter un bloc facultatif room.settings.browserProtocol, avec schéma strict zod/mini. Proposition de forme, non encore acceptée par le moteur :

```json
{
  "settings": {
    "browserProtocol": {
      "enabled": true,
      "rules": [
        {
          "id": "optical-transmission",
          "enabled": true,
          "target": "cookie",
          "name": "SIGNAL",
          "value": "ORION",
          "encoding": "plain",
          "trigger": {
            "type": "signal-rise",
            "entityId": "receiver",
            "port": "out"
          },
          "repeat": "once-per-visit",
          "lifetime": { "type": "seconds", "seconds": 86400 },
          "cleanup": "on-reset"
        }
      ]
    }
  }
}
```

L'exemple suppose une sortie booléenne 'out' ; résoudre le port réel via le registre actuel, ne pas inventer un alias. Entrée : trigger = {"type":"room-enter"} ; session : lifetime = {"type":"session"}. Encodages : plain, hex, rot13, reverse. repeat : once-per-visit, every-rise ; cleanup : on-exit, on-reset, expiry-only. on-exit inclut le reset ; on-reset garde le cookie lors d'une transition, mais le supprime quand sa salle d'origine est recommencée.

Version : si main est encore v13 au moment de fusionner, proposer v14 avec migration explicite pure (ajout facultatif seulement). Sinon utiliser la prochaine version libre, sans conflit avec d'autres branches. Absence du bloc = OFF, pas de réécriture automatique des anciennes salles. Vérifier la chaîne complète de migrations, fingerprint et compatibilité sauvegarde.

Plafonds MVP proposés : 16 règles par salle ; 512 octets UTF-8 avant encodage, 2048 octets maximum pour la paire nom=valeur finale après encodage URI ; 16 cookies AGI-R simultanés par espace de jeu (budget partagé entre salles ; aucune éviction silencieuse d'un indice). Noms physiques uniques après construction ; erreur sur les doublons d'une salle, indépendamment de l'état actif. Revalider références après renommage/suppression d'une entité, et après duplication/import. Aucun attribut cookie libre dans le JSON.

## 4. Déclenchement et architecture

- Contrat pur dans content/browser-protocol.ts (nom proposé) : schéma, encodages, noms, validation, planification d'effets. Réutiliser roomSchema et diagnostics.
- SignalGraph / World : observer les sorties booléennes après propagation stable à un tick validé ; jamais pendant un état intermédiaire, une édition, une tentative de simulation annulée ou un replay pur. Pas de DOM dans World, pas de nouvelle dépendance du graphe envers le navigateur. Émettre ou dériver une intention typée ; adapter aux événements existants.
- Front montant : false -> true uniquement ; à l'entrée initialiser la référence avec les sorties stabilisées, sans déclenchement si déjà vraie. La règle room-enter s'exécute après initialisation réussie de la salle active, jamais pendant préchargement. Photo, laser, console, séquence et combinaison passent par leurs sorties existantes si elles existent ; sinon étendre les événements typés dans un lot distinct.
- Une fois par visite = un succès par règle durant l'entrée courante, y compris si le signal retombe. Chaque front = une nouvelle transmission qui remplace le cookie et renouvelle sa durée. Les règles ne deviennent consommées qu'après vérification du succès ; pas de boucle automatique de retry ; un nouveau front ou un redémarrage permet de réessayer.
- Adaptateur navigateur dans la couche apps/session.ts (ou module dédié utilisé par celle-ci et par Player/Lab), interface injectable pour les tests ; aucune écriture lors de construction des World non actifs dans Journey.
- Distinguer visite réelle, reset, restauration, rebuild d'édition et rejeu. Une restauration ne doit pas simuler une nouvelle entrée, ni rejouer les effets passés ; conserver dans l'état de visite les règles déjà exécutées et les états de front nécessaires. Si un indice nécessaire a disparu, offrir un moyen de le retransmettre (mécanisme répétable ou reset).
- Aucun timer permanent, polling des cookies, réseau, asset, worker, canvas, draw call ni travail par frame. Lecture de document.cookie uniquement autour d'une écriture/vérification/nettoyage explicite ; plan léger seulement si activé.

## 5. Cookies, isolation et cycle de vie

Nom physique proposé : AGIR_P_<namespace-jeu>_<roomId>_<name> pour Player et AGIR_T_<session-test>_<roomId>_<name> pour Studio/Lab. Encoder de manière stable et non ambiguë les segments (identifiants séparés avec longueur ou séparateurs réservés) ; ne pas tronquer de façon à créer de collisions. Namespace de partie/slot stable et opaque, sans donnée personnelle. L'auteur et le joueur doivent pouvoir identifier le cookie au moyen de son suffixe et d'un indice de lore.

Écriture conceptuelle :
```ts
document.cookie = name + '=' + encodeURIComponent(encodedValue)
  + '; Path=' + appCookiePath
  + '; SameSite=Lax'
  + (isHttps ? '; Secure' : '')
  + (maxAge === undefined ? '' : '; Max-Age=' + maxAge);
```
appCookiePath provient de la base de déploiement Vite (ex. /AGI-R/ sur GitHub Pages, / en local), jamais du contenu importé. Pas de Domain : cookie host-only. Chemin et domaine ne sont pas une frontière de sécurité ; les autres applications de même origine peuvent lire les données. Pas de HttpOnly : le cookie doit être lisible dans le navigateur. HTTPS en production ; ne pas imposer Secure au serveur de développement HTTP.

Vérifier après écriture la valeur exacte par lecture du nom (pas une recherche par sous-chaîne), gérer exceptions et refus silencieux. Une durée session omet Max-Age, mais la restauration de session du navigateur peut prolonger sa présence ; une durée en secondes correspond à l'horloge réelle, pas au temps de simulation. Le navigateur peut supprimer les cookies plus tôt. Les cookies peuvent être transmis aux requêtes HTTP de même hôte/chemin : aucune donnée sensible, identifiant utilisateur, jeton, autorisation, tracking ou secret réel. Un site statique n'empêche pas l'envoi des cookies au serveur d'hébergement.

Nettoyage : utiliser le même nom et Path, Max-Age=0 ; conserver un registre borné des noms créés par l'application et de leur portée, distinct du contenu et par namespace. Ne jamais supprimer des cookies étrangers ni ceux d'un autre slot. Sortie, reset et expiration respectent la règle ; nouvelle partie nettoie seulement l'ancien namespace explicitement remplacé, pas les autres parties. Une session de test utilise son namespace propre, nettoyé en quittant Tester, au reset ou par bouton dédié, même si la règle prévoit une durée supérieure ; après crash, nettoyage des namespaces de test obsolètes au prochain démarrage auteur. Aucun accès aux cookies Player depuis le test, aucune modification de la sauvegarde réelle. Ne pas compter sur unload pour garantir le nettoyage.

L'option reste hors authentification et progression fiable : tout cookie est manipulable, toute réponse embarquée dans JSON est inspectable avant son déclenchement. Aucune prétention anti-triche. Pour un futur mode « lecture d'une valeur modifiée », limiter les noms au namespace de la règle et utiliser un déclencheur explicite, jamais comme autorisation réelle.

## 6. Gameplay et accessibilité

Exemple de salle de qualification : un laser est dirigé vers un détecteur, le détecteur passe à vrai, un terminal ou l'écran du robot affiche un message de lore configuré dans les mécanismes existants : « Transmission terminée. Mémoire externe du navigateur. » Aucun toast ne révèle directement ORION. Le joueur ouvre les outils de développement (Firefox : Stockage > Cookies ; Chromium : Application > Cookies), trouve le cookie se terminant par SIGNAL et entre ORION dans le terminal. La validation reste celle du terminal normal.

Variantes auteur : fragments dans plusieurs salles (on-reset ou expiry-only), message hexadécimal, donnée temporaire avec mécanisme répétable, cookie initial volontairement énigmatique. Ne pas rendre la perte d'un cookie irréversible ; prévoir une retransmission et un indice secondaire. Si stockage indisponible, afficher un diagnostic diégétique sobre et offrir une solution de secours accessible explicitement via un terminal/carnet ou un canal équivalent, configurée/testée par l'auteur ; ne pas ignorer silencieusement l'échec. Ne pas révéler une réponse avant son déclencheur. Les énigmes imposant les outils de développement doivent être annoncées comme telles ou disposer d'un parcours alternatif sur appareils sans outils accessibles. Respecter les préférences de stockage et les exigences de consentement applicables ; aucune persistance cachée pour du suivi.

## 7. Extensions ultérieures, après MVP

Même modal, même déclencheurs, même cycle de vie lorsque pertinent. Ajouter chaque support à une union discriminée et à un adaptateur spécifique seulement quand il est testé.

| Support | Usage | Précaution |
|---|---|---|
| localStorage | mémoire persistante, fragments inter-salles | clés préfixées, quotas et nettoyage |
| sessionStorage | mémoire temporaire de l'onglet | restauration de session possible |
| Console JS | diagnostic ou message d'AGI-R | pas de JS exécutable fourni par l'auteur |
| Titre d'onglet / favicon | indice textuel ou visuel | restaurer le titre/icône d'origine, accessibilité |
| Fragment URL | indice visible dans l'adresse | AGI-R utilise #/play et #/benchmark : ne jamais casser le routeur ; différer tant que non résolu |
| Métadonnées / commentaires HTML | message dans le DOM inspecté | insertion texte via API DOM, pas innerHTML, ne pas confondre DOM et source HTTP |

Pas de requêtes externes, notifications système, accès au presse-papiers automatique, ouverture de fenêtres ni collecte. Le Ghost Protocol reste distinct : aucun couplage implicite ou génération automatique de leurres.

## 8. Lots et réception Codex

BP-0 : ré-auditer HEAD, modal Niveau, session, World/SignalGraph, Journey, snapshots, schéma et base Vite ; vérifier branches concurrentes et baseline. Choisir noms définitifs.
BP-1 : contrat strict, migration, encodages, règles de validation et tests purs, adaptateur injectable. Pas de contrôle visible sans effet réel.
BP-2 : exécution commune Player/Lab, déclenchements, isolation, nettoyage, erreurs et restauration. Tests sur adaptateur fake et navigateur.
BP-3 : onglet Niveau, éditeur transactionnel, diagnostic source/port, aperçu pur, tests mode édition/test/undo/import/export. Aucun effet Player dans Studio.
BP-4 : scène Lab et exemple de campagne, indices et secours, documentation auteur, ADR, STATUS, mesures et validation humaine.
BP-5 (optionnel) : supports supplémentaires, séparément.

Critères de réception obligatoires :
- Salles anciennes et protocole OFF : zéro appel au stockage, aucune régression ; Ghost OFF/ON indépendant.
- Cookie absent avant déclenchement ; nom/valeur/Path/durée attendus après ; Unicode, hex, ROT13, inversion, valeurs contenant ; = %, tailles limites ; refus du stockage sans crash.
- Front stable, signal maintenu, plusieurs fronts, répétition, entrée déjà vraie, reset, sortie, retour, restauration et préchargement ; aucun doublon ni renouvellement non voulu.
- Test et Player indépendants même à origine identique ; aucun effet en édition, undo, import, replay, rebuild ou annulation. Aucun cookie étranger supprimé. Ancien namespace de test nettoyable.
- Export/import roundtrip, migration, références inconnues, port angulaire, identifiants en conflit, valeurs trop longues, bornes de quotas ; diagnostic explicite et navigation vers source.
- E2E Chromium et Firefox (si disponible), base / et /AGI-R/, vérification réelle via API navigateur ; expiration courte et suppression ; test manuel de découverte dans les outils de développement.
- Profil Eco/Normal/Fluidité : mêmes indices, pas de dépendance GPU ni changement du contrat 20 FPS nominal / 30 max. Mesures avant/après, aucune qualification matérielle sans mesure.
- npm run lint, npm run typecheck, npm test, npm run build, npm run test:e2e ; préciser résultats réels, ne pas déclarer implémenté sur la seule présence de cette documentation.
