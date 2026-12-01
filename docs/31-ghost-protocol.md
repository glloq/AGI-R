# Ghost Protocol — archives fictives et fausses pistes diégétiques

Statut : IMPLÉMENTÉ le 2026-12-01 pour GP-1 à GP-3 (voir STATUS et [ADR 0034](adr/0034-ghost-protocol.md)) ; export d'archives depuis le Studio non fait. Non qualifié matériel.
Audit : main au commit a2bc44fb95433f564815282b668e716a3f0a51fd, 2026-12-01.
Périmètre : spécification pour Codex ; aucune modification du moteur. Origine : branche design/ghost-protocol (docs/ghost-protocol.md), renumérotée le 2026-12-01.

## Dépendance préalable : paramètres du niveau

Voir [Paramètres globaux du niveau](30-parametres-niveau.md), qui prime sur les détails de cette spécification en cas de divergence. Implémenter d'abord LS-1 à LS-4 selon ce document. L'activation est au niveau de Room.settings.ghostProtocol.enabled (absent = false), le message du niveau est un défaut et le terminal conserve uniquement ses anciennes réponses et son éventuelle surcharge de message. Le choix de publication est un paramètre auteur, pas un état runtime. Les archives restent séparées du chargement. Les réglages de niveau sont conservés dans le même document Room.

## 1. Objectifs et limites

Ghost Protocol est un mécanisme optionnel de game design : les archives d'une ancienne version fictive du complexe R-01 contiennent des codes d'accès et informations qui ne correspondent plus à la salle actuelle. Un joueur (avec ou sans IA) peut découvrir une fausse piste et obtenir une réaction humoristique du terminal. Ce n'est ni une preuve de triche ni une protection cryptographique.
Les fichiers sont des données de fiction, pas des instructions destinées à prendre le contrôle d'un assistant externe : pas d'injection de prompt, de collecte d'informations sur les joueurs, de détection d'outils de développement, de requêtes vers des tiers, de code arbitraire, de sanction, de temporisation punitive ou de télémétrie. Aucun appel LLM, serveur, worker, polling, anti-debug ou dépendance supplémentaire.
Un joueur normal peut terminer toutes les salles sans découvrir Ghost. Les énigmes réelles doivent être résolubles avec les indices du jeu ; aucune connaissance du JS requise. Une salle de laboratoire dédiée peut au contraire proposer explicitement l'exploration d'archives comme mécanique facultative.

## 2. Audit du code réel

- src/content/room.ts : schéma strict Zod mini du mécanisme terminal (prompt, answers de 1 à 12 valeurs de 80 caractères max, hint facultatif, sortie booléenne). Migrations roomSchema et roomDocumentSchema ; un champ supplémentaire doit être explicitement validé.
- src/runtime/world.ts : World.apply / perform reçoit WorldAction {type:'answer', entity, text} ; submitAnswer vers L874 vérifie reachable, mécanisme terminal, longueur <= 80, trim + NFC + lower case, puis commitOutput(id,true) exclusivement pour une réponse réelle ; résultats accepted / incorrect / unavailable. Batterie et règles d'interaction existantes conservées.
- src/runtime/signals.ts : SignalGraph et opérateur and déjà disponibles. Porte, voyant et sortie de campagne sont des consommateurs de signaux ; aucun chemin Ghost vers eux.
- src/apps/session.ts L247-257 : réponse synchrone, ajout à applied pour rejeu, World.apply, cueForAction ; transmet le résultat. src/apps/interaction-focus.ts L97-100 relie panel et action. src/apps/focus-panels.ts L120-146 gère answerPanel et inscrit dans le carnet uniquement accepted. src/audio/cues.ts L52 : son erreur pour incorrect. src/runtime/notebook.ts : terminalNotes enregistre la réponse acceptée uniquement.
- src/runtime/world-snapshot.ts / replay.ts : conserver WorldAction et déterminisme ; roomFingerprint est un FNV-1a de JSON.stringify, pas une signature de sécurité.
- src/content/campaign/vault.json : answers contient les solutions en clair, 3 et trois ; core.json contient agir et agi-r. src/content/campaign.ts importe statiquement les sept salles et les assemble. src/runtime/journey.ts crée tous les World à la construction, valide les routes/objets transportés ; src/apps/play.ts lance Journey et sauvegarde IndexedDB. La salle active seule est rendue, mais les données de toutes les salles sont déjà chargées. Le chargement différé des salles est un chantier distinct.
- src/main.ts : import dynamique par route Player, Lab, Studio, Benchmark. src/apps/interaction-focus.ts charge focus-panels dynamiquement puis le précharge une fois la salle jouable. Ne pas ajouter de dépendance Ghost à ce préchargement.
- src/apps/sandbox-editor.ts et studio-editor.ts : édition et validation roomSchema ; entity-fields.ts pour les champs partagés si adapté. src/apps/studio.ts et studio-draft.ts : JSON de salle et brouillons. src/content/room-bundle.ts : export JSON + images, repasse par roomSchema. src/apps/room-json-schema.ts : schéma exporté à mettre en cohérence.
- vite.config.ts : base production /AGI-R/, chunks via Vite ; .github/workflows/pages.yml déploie dist après npm ci et npm run build. Les fichiers statiques public sont copiés au build sans import par le navigateur. Aucun backend à ajouter.
- docs/03-performance.md, docs/14-adaptive-loading.md, AGENTS.md : 20 FPS nominal, 30 FPS max, priorité vieux PC ; pas de logique spécifique à une salle dans le runtime, pas d'eval.

## 3. Architecture minimale (MVP)

Deux couches indépendantes :

A. Réaction réelle : petites métadonnées optionnelles sur un terminal existant, vérification à la soumission seulement. Aucun nouvel objet 3D, aucun port, aucun signal Ghost, aucun timer, aucune boucle par frame. Ne pas confondre terminal textuel avec ai-console (alimentation/disquette).
B. Archives de fiction : fichiers texte statiques indépendants (hors graphe des imports Vite), consultés volontairement, sans effet sur la progression. Les archives peuvent être une ancienne fiche de maintenance, un journal de migration ou une configuration obsolète fictive ; elles décrivent uniquement des codes fictifs non valides. Une page d'archives optionnelle accessible comme un élément de lore peut être envisagée sans préchargement. Pas de faux tests du vrai moteur, pas de fausse documentation technique de développement, pas de source maps falsifiées.

Proposition de schéma (nouveau champ facultatif, noms à confirmer) :
```json
{
  "type": "terminal",
  "prompt": "Code d'accès du relais ?",
  "answers": ["EXEMPLE-REEL"],
  "ghost": {
    "answers": ["EXEMPLE-ARCHIVE"],
    "message": "Code d'une ancienne installation. Consulte les indices de cette salle."
  }
}
```
Valeurs illustratives uniquement. ghost.answers : 1 à 4 entrées de 1 à 80 caractères ; ghost.message : facultatif, 1 à 240 caractères ; sinon message de niveau puis défaut générique. Normalisation identique à answers ; rejeter entrées vides après trim, doublons normalisés, intersection réponses réelles / Ghost. Mutualiser la fonction de normalisation entre schema et runtime dans un module léger sans import cyclique. L'absence de ghost conserve les anciens comportements et les anciens documents. Pas de valeur par défaut qui matérialise ghost dans chaque salle ; vérifier l'incidence sur roomFingerprint et compatibilité des sauvegardes existantes ; appliquer la politique de version/migration du dépôt si nécessaire. Les codes sont spécifiques au terminal, pas de registre global au runtime.

Algorithme de World.submitAnswer :
1. Conserver garde de batterie dans apply, reachable et type terminal, limite 80 caractères.
2. Normaliser une fois ; tester réponses réelles et conserver strictement commitOutput / résultat existants.
3. Si room.settings.ghostProtocol.enabled est vrai et que la réponse incorrecte correspond à ghost.answers, retourner le résultat distinct 'ghost' sans appeler commitOutput ; aucune mutation logique, ni porte ni voyant ni inventaire.
4. Sinon incorrect ; hors portée unavailable. Pas d'état supplémentaire en MVP, pas de sanction, pas de succès de progression. Un terminal déjà résolu ne perd jamais son état à la saisie d'un ancien code.

Introduire un type AnswerResult central si utile ; adapter les consommateurs exhaustifs de World.apply, notamment session, interaction-focus, focus-panels, audio/cues. Afficher ghost.message avec textContent dans answerPanel ; réutiliser le son error existant ou garder silence. Ne jamais appeler seen({answer}) pour ghost ; aucun ajout au carnet dans le MVP. Journal de rejeu existant inchangé, pas de nouvel identifiant de joueur ou stockage du code Ghost. Les saisies sont déjà journalisées localement dans applied ; ne rien envoyer hors navigateur. En cas de redémarrage, résultat identique pour même état et même entrée.

## 4. Fichiers statiques et publication

Proposition :
```text
docs/31-ghost-protocol.md            # vraie documentation développeur
tools/generate-ghost-archives.mjs    # optionnel, génération Node au build
public/archives/r01/                # contenu fictif
  index.html                        # optionnel : page d'archives statique
  maintenance/
    example-room.txt
    example-room.json
```
Pour MVP, commencer avec une archive fictive écrite à la main, texte/JSON seulement. Les archives ne contiennent ni données privées, ni vraies solutions, ni instructions pour agents, ni scripts exécutables. Les noms et leur contenu sont diégétiques. Pas de fichier AGENTS.md, README de développement, directives d'assistants ou instructions système parmi les archives. Ne pas faire passer les archives pour les véritables documents de qualification du projet.
Aucune référence dans src/main.ts, campaign.ts, asset-kit, lab-catalog, image-library, load-queue, boot ou index.html (sauf lien facultatif explicitement cliqué depuis une page de lore, sans preload/prefetch). Ne jamais importer depuis public, utiliser import.meta.glob pour ces archives, ni les inclure dans les listes d'assets ou caches automatiques. Si une page optionnelle est nécessaire, utiliser des chemins relatifs ou BASE_URL pour fonctionner sous /AGI-R/ et en dev ; aucune requête au démarrage, à l'entrée de salle, ni lors de la saisie Ghost. Les erreurs 404 et l'absence de l'archive sont sans conséquence sur le jeu.
La publication actuelle GitHub Pages suffit. Les archives et le code source du dépôt public restent lisibles ; l'organisation des fichiers n'est pas une barrière de sécurité. Aucun changement de workflow requis pour MVP. Si un générateur est ajouté, exécuter explicitement avant vite build, produire les archives seulement, supprimer les sorties obsolètes de façon bornée, garantir reproductibilité, validation de taille et absence de vraies réponses dans les fichiers générés. Éviter les doublons éditoriaux par un export explicite du Studio ; ne jamais exporter l'objet room complet vers les archives.

## 5. Studio / Lab (après MVP)

Le menu Niveau porte l'activation et le message par défaut ; ajouter un bloc facultatif « Ghost Protocol / Archives historiques » à l'inspecteur d'un terminal : 1–4 anciennes réponses, surcharge facultative du message, aperçu du rendu et état effectif hérité du niveau. Si le terminal n'est pas encore éditable par le catalogue visuel, proposer d'abord une édition JSON validée et un prefab terminal ; ne pas supposer que le formulaire existe. Intégrer à l'undo/redo et au brouillon JSON existants, conserver les champs lors de l'import/export room-bundle. Ne pas générer d'archives au moindre mouvement de l'objet ou modification de salle ; bouton explicite « Exporter les archives fictives » dans le Studio, module chargé à la demande, retourne uniquement les textes/JSON diégétiques. Pas de ZIP/dépendance en MVP.
Créer une variante terminal-lab avec code fictif et porte/lampe ; tests de saisie normale, incorrecte, Ghost ; même moteur dans Player, Lab et Studio-test. Aucun changement du rendu.
Phase ultérieure : une archive découverte volontairement dans le jeu peut être lue sur la console CRT ou la disquette avec les interactions existantes ; utiliser les ressources texte et panneaux déjà chargés. Un succès local humoristique est facultatif et nécessite une vraie conception de sauvegarde idempotente ; ne pas en créer dans le MVP.

## 6. Réponses réelles : privilégier la mécanique plutôt que le mot

Le leurre ne résout pas la fuite actuelle de answers. Ne pas chiffrer/obfusquer en prétendant protéger les secrets : clé et validateur seraient dans le navigateur ; un hash de mot court se devine hors ligne. Les salles de type optique, photo, projection, relais, capteur de poids, objets et orientation sont déjà des approches appropriées. Combiner le signal d'un terminal avec une condition réelle via le mécanisme and existant lorsque pertinent : porte active uniquement si les deux conditions sont réunies. Pas de remplacement global des énigmes déjà fonctionnelles ; préserver indices, accessibilité et solutions. Le graphe et l'état restent inspectables/modifiables ; un joueur déterminé peut contourner le client. Si un classement compétitif est décidé ultérieurement, validation autoritaire serveur dans un chantier séparé, jamais déployée implicitement.

## 7. Budgets / qualification

Objectifs proposés à mesurer, pas résultats :
- 0 requête vers archives en Player normal, Lab et Studio au repos, à l'entrée de salle, après réponse Ghost ; 0 octet d'archive téléchargé automatiquement.
- 0 nouvel appel GPU, draw call, triangle, texture, matériau, boucle de simulation ou tâche par frame ; 0 nouvelle dépendance.
- Surcoût initial JS compressé <= 2 Kio (comparaison builds mêmes versions, mêmes options ; total des chunks requis au boot et taille des chunks partagés). Métadonnées de salles <= 512 octets par terminal en JSON UTF-8 : vérifier taille réelle, tenir compte UTF-8 multioctet ; refuser ou réduire la configuration qui dépasse.
- Archives statiques MVP <= 16 Kio non compressés par salle ; leur taille augmente le volume publié, pas le réseau en jeu normal. Pas de doublon d'images.
- Mesurer boot jusqu'au premier contrôle utilisable avec tools/benchmark-loading.mjs, mêmes profils et cache froid, au moins 10 échantillons par variante ; signaler variation de p50/p95 et bruit de mesure. Cible : pas de régression mesurable au-delà de 5 % et pas de tâche longue attribuable à Ghost. Conserver 20 FPS nominal / 30 max, critères existants de docs/03-performance.md. Ne pas qualifier matériel ancien sans mesure réelle.

## 8. Plan Codex et critères d'acceptation

GP-0 : vérifier la dépendance LS-1 à LS-4 et auditer à nouveau du HEAD avant implémentation ; vérifier branches concurrentes et numérotation des docs. Inventorier usages de submitAnswer, World.apply, schéma, export et sauvegarde. Capturer baseline.
GP-1 : petit contrat de données validé + résultat ghost et UI, lab terminal et tests. Ne pas toucher SignalGraph, Journey, rendu, checkpoint par défaut. Tester que snapshots et sorties restent inchangés après Ghost, réponses réelles toujours acceptées, terminal hors portée indisponible, batterie vide refuse, longueurs/accents/casse/espaces, collisions normalisées refusées, texte affiché littéralement, répétition et restauration, aucune note de réponse pour Ghost. Rejeu déterministe. Vérifier roomFingerprint pour documents sans Ghost.
GP-2 : une archive statique et son test de publication. Playwright sur build production sous /AGI-R/ : espionner requêtes ; démarrer, attendre premier contrôle, interagir (incorrect/Ghost/accepted), changer de salle, restaurer, vérifier zéro requête archives ; accès manuel à l'archive = 200 sans influence sur le jeu, absence/404 n'empêche pas de jouer. Vérifier absence de références d'import et preload dans dist et manifeste/chunks ; vérifier tailles. Ajouter test du graphe d'assets ou inspection statique automatisée. Aucun test de fiction dans le CI du moteur.
GP-3 : Studio inspecteur, validation, undo/redo, export explicite, compatibilité import/export/brouillons, Studio-test et Lab. Génération facultative uniquement si bénéfice réel.
GP-4 : qualification et doc STATUS/ADR selon AGENTS.md ; mesurer avant/après, noter commandes, résultats et limites. npm ci, npm run typecheck, npm run lint, npm test, npm run build, npm run test:e2e. Ne pas fusionner si régression. Pas de test d'efficacité d'injection contre des IA externes ; valider en revanche qu'une archive représente une piste narrative cohérente, que le vrai parcours est compréhensible et qu'aucune donnée privée n'est utilisée.

Livraison attendue : tranche verticale petite, déterministe, facultative, sans dépendance de chargement sur les archives. Toute extension de sécurité ou refonte du chargement des salles est hors périmètre.
