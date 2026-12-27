# Neural Boot V77 — contrat et plan d'intégration AGI-R

## Statut et référence figée

Base auditée : main, commit 86dd6798d115cbfd59e5a02986a9ce217e2d4c53.
Branche de préparation : feature/neural-boot-v77. Aucun remplacement du boot courant à ce stade.
Références à conserver intactes :
- public/demos/AGI-R_NeuralBoot_V77_optim.html : laboratoire (86 036 octets, 28 679 gzip niveau 9, blob db01d2ea5cf71b9656d6693033095d017bebd059).
- public/demos/AGI-R_NeuralBoot_V77_runtime.html : runtime (78 511 octets, 26 122 gzip niveau 9, blob 7c415b00229d1a332a7c944caf20bffcf0a67d1a) ; modifié le 2026-12-20 pour la zone d'envoi autour du cube (BOOT-2, docs/121, ADR 0193), avant : 76 435 octets, blob b86dcfec75b3483eb6037101755a460cb80920f2.
Les deux blobs ont été vérifiés après dépôt. Ne pas copier le laboratoire dans le chemin de production, ni maintenir deux implémentations divergentes : extraire les modules depuis le runtime, puis conserver les HTML comme références historiques de comparaison.

## État d'implémentation (2026-12-12, lots NB-1 et NB-2)

Fait sur feature/neural-boot-v77 (compte rendu et mesures : docs/status/2026-12-12-nb-1.md) :
- P1 : `src/loading/neural-boot/engine.js` **généré** depuis le runtime V77 par `tools/neural-boot-extract.mjs` (remplacements exacts et vérifiés, racine fantôme, aucun changement de dessin), `index.ts` (montage, phases, journal réel, accueil par-dessus, autorisation unique, transfert, libération), `engine.d.ts` (contrat typé). Les noms `render.ts`, `projection.ts`, `audio.ts`, `controller.ts` proposés au § 3 n'ont pas été créés : découper le moteur aurait été une réécriture ; une seule source, la référence, reste.
- P2 : `src/game.ts` = boot seul ; `src/game-runtime.ts` importé après la première image. Choix retenu au § 2 : mini-monde d'abord ; aucun accueil depuis le 2026-12-27 (greg) : la sauvegarde reprend seule, sinon une nouvelle partie commence. Session `held` jusqu'au transfert, prêt = première image dessinée confirmée à l'image suivante.
- P3 (partie) : validations des niveaux fractionnées avec un tour de page entre deux, manifeste réutilisé, travaux optionnels (préchauffage des shaders, panneaux, Browser Protocol) reportés au transfert. Pas de chargement paresseux des salles (Journey inchangé).
- P5 (partie) : `?boot=classique` garde l'ancien écran ; banc reproductible `tools/boot-bench.mjs` ; budget mesuré boot + moteur importé.
- Réglages auteur (demande de greg) : couleurs, animation de la boule, rayons du cube dans Réglages du niveau → Chargement, `settings.loading.boot` copié dans le manifeste.
- NB-3 (réponses 390-395 de greg, ADR 0157, docs/status/2026-12-12-nb-3.md) : P4 fait, le mini-monde à chaque salle entrée et à « Recommencer la salle » (mode `over`) ; transmissions internes dans le panneau Zindustries ; titre et message du boot par niveau.
Reste : Firefox et vrai PC faible, comparaison au pixel automatisée, la partie « lore » du boot (plus tard, q. 392).

## 1. Objectif et invariants

Le Neural Boot est un mini-monde Canvas 2D à projection perspective mathématique, sans Three.js ni réseau propre, destiné à être visible et contrôlable avant le chargement du moteur. Il ne doit pas retarder la première salle. Préserver le visuel V77 : vide noir, limites invisibles 32 m × 32 m, boule verte flottante, contrôle ZQSD (positions physiques KeyW/A/S/D) + flèches et tactile, caméra, cube incliné tournant, halo et faisceau unique, 16 directions du sol, flash de démarrage concentré (dégradé réutilisé), bicolore en fonction de la distance, ombre de contact noire à l'absorption, iris carré, sons synthétiques anticipés et double ding. FPS auto 12/10/8, résolutions 640×360 / 480×270 / 320×180, temps de déplacement indépendant de la fréquence. Aucun vrai éclairage 3D, texture externe, police externe, nouveau contexte WebGL, serveur ou simulation du moteur dans le boot. Pas de nouvelle animation ni modification esthétique sans validation.

## 2. Séquence de production recommandée (décisions proposées, à valider)

**Remplacé le 2026-12-27 (greg)** : plus de menu ni de choix au démarrage, donc plus de phase `awaiting-choice`. La sauvegarde reprend seule, sinon une nouvelle partie commence ; « Nouvelle partie » (avec confirmation) est dans la fenêtre Pause. Voir docs/status/2026-12-27-boot-sans-menu.md.

Distinguer le démarrage du document et le démarrage de la partie. Le menu actuel Nouvelle partie / Continuer, aide et réglages reste fonctionnel, notamment la confirmation d'écrasement. Ne jamais autoriser le cube tant que le choix et la première image jouable ne sont pas acquis. Proposition : affichage immédiat du mini-monde et chargement du menu/manifest en arrière-plan ; au moment du choix, suspendre les entrées du boot et afficher le menu au-dessus (sans cacher le choix derrière le Canvas). Reprendre le mini-monde après sélection, unlock audio dans le geste utilisateur, poursuivre le chargement du niveau choisi. Autre solution admissible : menu léger d'abord, mini-monde dès le clic, si l'on préserve la première peinture avant tout import lourd. Choisir et tester explicitement; ne pas lancer automatiquement une nouvelle partie si une sauvegarde existe.

Machine d'états par tentative : boot-visible → loading → awaiting-choice (si nécessaire) → preparing-level → playable-ready → absorbing → transferred → disposed. Error/cancel possibles depuis chaque phase de chargement, retour menu ou retry. Un identifiant de tentative et un AbortController par chargement/session ; aucune notification d'une tentative obsolète. Le boot ne doit pas accepter deux autorisations ou deux transferts, et le niveau ne doit pas simuler pendant l'attente de l'iris.

Le signal réel prêt exige données et familles validées, sauvegarde choisie et restaurée, assets indispensables du niveau chargés, session construite, WebGL non perdu, première image dessinée avec succès (confirmation frame suivante), et session verrouillée pour le joueur. Pas de délai artificiel minimum, de pourcentage de progression fictif ou de ready à la seule résolution d'import(). Garder le vrai Canvas WebGL sous l'overlay, visible en termes de rendu (pas display:none, taille non nulle); bloquer les entrées et les ticks. À agi-neural-transfer, contrôler une nouvelle fois tentative et contexte, retirer l'overlay, libérer les ressources du boot, focus Canvas du jeu, activer simulation, audio, cinématique/charge capsule réelle et signal d'entrée de salle exactement une fois. Temps absorption ~720 ms + iris ~620 ms dans le prototype. Si la session échoue après ready, annuler l'autorisation via fermeture de la tentative et montrer une erreur/retry, jamais transférer dans le noir.

## 3. Fichiers à créer

Noms proposés, à adapter aux conventions du dépôt :
- src/loading/neural-boot/index.ts : factory mountNeuralBoot(host, options) sans effets globaux au chargement du module. Expose handle typé, état, readiness, métriques, signal de transfert et dispose idempotent.
- src/loading/neural-boot/render.ts et projection.ts : extraire moteur, caches géométriques, visibilité, occlusion, flash et boucle de rendu. Scoper DOM, CSS et événements à l'overlay; aucune réécriture graphique. Découper uniquement si cela n'ajoute pas de dépendance lourde.
- src/loading/neural-boot/audio.ts : réutiliser le PCM et la logique d'unlock, synthèse différée/fractionnée, fermeture des sources, pas de régression au premier accès.
- src/loading/neural-boot/neural-boot.css : styles isolés (pas de règles html/body/canvas/button globales issues du prototype). Import léger ou styles critiques inline selon mesure.
- src/loading/neural-boot/controller.ts : coordination du cycle de vie, erreurs, générations de chargement, passage de main, ownership.
- src/game-runtime.ts : isoler le graphe lourd de l'actuel src/game.ts ; export fonction explicite async, pas d'auto-mount à l'import.
- tests/neural-boot.test.ts : logique et machine d'états, régulation, annulation et libération.
- tests d'intégration Playwright : ajouter des cas dans les specs jeu existantes ou une spec neural-boot dédiée selon structure réelle du dépôt.
- tools/budget-notes/neural-boot.md et docs/couts/ : budget distinct boot initial, moteur importé, total sans double compte, pic CPU/RAM. Ajouter une note si le budget de croissance le requiert.

## 4. Fichiers existants à auditer et adapter

| Fichier | Modification attendue |
|---|---|
| index.html | Remplacer le plein écran SVG initial par un hôte léger du Neural Boot pour le jeu public seulement. Conserver fallback statique (JS désactivé/Canvas indisponible), accessibilité, messages d'erreur/retry, redirection anciens liens Studio. Ne pas importer Three avant première peinture. |
| src/game.ts | Supprimer imports statiques du player et package lourd; bootstrap léger, monter boot, attendre une vraie opportunité de peinture (nextPaint), puis import dynamique de game-runtime. Récupérer erreur d'import, annulation et dispose. |
| src/loading/boot-page.ts | Router événements de chargement vers le bon overlay; l'ancien showBoot(ready) ne doit pas cacher le Neural Boot avant transfert. Préserver compact et fallback, fonctionnement Studio. Éviter listener dupliqué. |
| src/loading/boot-screen.ts | Garder le chargement compact historique pour Studio, tests/édition, context restore et cas courts si nécessaire. Définir quels événements ouvrent Neural Boot vs compact, sans doubler les animations/transmissions. |
| src/loading/browser.ts | Étendre BootUpdate/LevelLoading de façon rétrocompatible si nécessaire : étape, progression réelle optionnelle, identifiant de tentative, room ID, ready distinct de menu-ready et transfer. Réutiliser reportBoot/nextPaint. Ne pas changer la sémantique du ready des autres hôtes. |
| src/loading/game-package-fetch.ts | Aujourd'hui fetch manifest puis Promise.all de tous les niveaux avec validation. Ajouter annulation fetch et validations; mesurer la première intégration à comportement identique, puis optimiser manifeste + niveau prioritaire + queue des autres. Ne pas contourner les limites de poids, readPackagedLevel et vérification version/id. |
| src/content/game-package.ts, src/content/level-loader.ts, src/content/campaign-manifest.ts | Auditer les invariants de validation, si chargement différé des niveaux; ne pas affaiblir validation ni format exporté. |
| src/runtime/journey.ts | Le constructeur attend les rooms et les routes; resume(saved,false) valide et peut migrer. Ne pas lui donner un sous-ensemble invalide. Un véritable lazy load nécessite une évolution dédiée du catalogue/availability et de la validation des liens; préserver checkpoint, inventaire, notebook, historique et rollback. |
| src/apps/player.ts | start() ouvre IndexedDB, vérifie sauvegarde, chooseStart, restaure photos, charge kit/floor lines/capsule, startSession. Ajouter options/callbacks de coordination pour le jeu public, rendre les opérations annulables, propager progression réelle et erreurs. Ne pas masquer le menu derrière boot; conserver confirmation. Distinguer montage du player et niveau prêt. Geler simulation/entrées jusqu'au transfert. Pour transition(id) et restart : garder rollback (journey.active ou checkpoint), titre et sauvegarde ; ne committer/sauver le changement qu'à la réussite de la préparation. Retour accueil : conserver save(true), envisager réutilisation sans location.reload en étape ultérieure. Ne pas activer automatiquement Neural Boot dans Lab Player. |
| src/apps/game-menu.ts | Hooks sur choix définitif (unlock audio dans le click synchrone), focus/entrées exclusives, aide/réglages, confirmation double clic si sauvegarde. chooseStart masque aujourd'hui sur abort mais ne résout pas la promesse : prévoir résultat d'annulation ou rejet contrôlé, cleanup callbacks. |
| src/apps/checkpoint-store.ts et src/runtime/checkpoint.ts | Préserver IndexedDB, migrations, photos et compatibilité; pas de suppression de save en cas d'échec de chargement. Fermer handles, blobs/imageBitmap à l'annulation. |
| src/apps/session.ts | startSession et construction World/View peuvent bloquer. Séquence firstFrame paint → compile → draw; firstPlayableMs établi après draw réussi; reportBoot ready dans RAF suivant. Exposer readiness par session/tentative et erreur/context-lost. Gate distinct de paused pour empêcher simulation, actions, diagnostic/save indus et effets sonores tant que boot actif. Différer browserEvent('enter'), warmShaders, focusPanel.preload et travaux optionnels jusqu'au transfert (ou budget strict). Gérer on abort/visibility/pagehide et pertes WebGL. Éviter d'ouvrir une autre session lourde pendant la préparation sans raison. |
| src/rendering/view.ts | Réutiliser precompile et warmShaders; pas de nouvelle compilation forcée ni rendu continu invisible inutile. Mesurer construction synchrone, compilation et premier draw séparément. |
| src/rendering/renderer-pool.ts | Garder réutilisation WebGL. Aujourd'hui transition construit la nouvelle session avant dispose ancienne, peut créer un 2e renderer. Mesurer pic mémoire et coût; éventuelle transition en deux temps avec rollback/reconstruction de l'ancienne session, ne pas détruire la seule session viable sans stratégie d'échec. Ne jamais partager le Canvas 2D avec WebGL. |
| src/core/load-queue.ts | Réutiliser priorités/concurrence/budget bytes; abort des tâches en attente et propagation du signal dans fetch/work. Ne pas exécuter deux schedulers concurrents sur les mêmes tâches. |
| src/core/loading.ts | Coordonner LoadingGovernor/économie et régulateur du boot 12→10→8. Séparer logique de rendu du jeu de celle du boot. Slices courts ~1–3 ms si mesuré utile; un import, un JSON.parse ou un appel WebGL synchrone ne devient pas interruptible par Promise. |
| src/apps/controls.ts, src/runtime/orbit-camera.ts, src/core/clock.ts | Auditer les conflits d'entrée/capture de pointeur, focus, horloges; garder bootstrap indépendant du moteur. Préserver commandes du jeu et touches relâchées à la transition. Pas de transfert du mouvement de boule au robot. |
| src/runtime/world.ts | État batterie vide/échec : pas de Game Over global établi. Définir déclenchement éventuel recovery uniquement avec une règle de gameplay explicite. Pas de changement batterie dans première PR. |
| src/apps/layout.ts et src/style.css | Scoper overlay, z-index, focus, dimensions et responsive; éviter collisions avec dialogues, HUD, canvas jeu, fullscreen, mobile et styles Studio. |
| vite.config.ts | Conserver entrées game/studio et découpage Three; vérifier build BASE_URL sous /AGI-R/, modulepreload et import dynamique. Pas de préchargement statique Three avant le boot. |
| tests/architecture.test.ts | Ajouter invariant graphe statique boot sans Three/Player/Lab/Studio, vérifier aussi graphe dynamique jeu sans Studio. Ne pas supprimer protections existantes. |
| tools/bundle-budget.mjs, tools/budget-parts.mjs | Auditer mesure actuelle : plafond JS initial 500 ko, cible 450 ko, seuil croissance 1,5 ko; inclure HTML/CSS dans coût boot et mesurer fermeture dynamique complète du moteur. Ne pas faire passer artificiellement le budget grâce à un import différé. |
| package.json et CI | Utiliser scripts existants, Node >=24 <25 selon package.json. Éventuel script de bench reproductible; ne pas ajouter de dépendance runtime. |

## 5. Contrat réel du prototype V77 et adaptation TypeScript

Avant exécution, window.NeuralBootConfig accepte title, levelTitle, text, fps (8..12 ou auto), lightColor, orbColor, cubeColor, orbFx, cubeRays, mode new/over, diagnostics. Le runtime fixe lightSeconds=1.8 et ne simule pas de délai réseau. API actuelle window.NeuralBoot :
- setLoadStatus({progress: 0..1, stage: string, lines: string[]}) : progression réelle, dernières lignes.
- setLevelTitle(title), setFPS('auto' | 8 | 9 | 10 | 11 | 12), setQuality('auto' | 'normal' | 'eco' | 'min').
- unlockAudio() : à appeler depuis une interaction autorisée; autoplay dépend navigateur.
- runLoadSteps(steps, {signal,budgetMs}) : coopératif, non préemptif.
- authorizeStart() : unique, seulement lorsque phase fly; force ready, pas d'autorisation chronométrée.
- agi-neural-transfer : CustomEvent window, detail.mode; émis une fois après iris. Le futur module doit scoper le callback à la tentative.
- getMetrics(), reset(), dispose() : instrumentation et cycle de vie. Le prototype dispose terminal; recréer une instance propre pour une nouvelle tentative au lieu de réutiliser ses listeners annulés. Tester les callbacks RAF/timers tardifs (y compris audio et transfert).
Extraire une interface typée équivalente, éviter globals et DOM IDs en production. Ajouter pauseInput, cancel/fail et signal de transfert par instance si nécessaire, sans modifier la logique de dessin. Ne pas exposer une console de test au joueur. Les couleurs, effets et texte restent configurables par campagne si besoin, sans changer le format de niveau dans la première PR.

## 6. Découpage d'implémentation (ordre recommandé)

P0 — conserver références, ajouter tests visuels et baseline build/bench sans changement jeu. Déjà références déposées, tests intégrés à écrire.
P1 — extraire mount/dispose dans module léger, tests unitaires et comparaison pixels déterministe. Aucun changement de main/Studio.
P2 — bootstrap dynamique, menu/choix, audio gesture, première session vraiment prête; signal d'erreur et annulation. Première intégration conserve campagne chargée intégralement pour limiter risque de régression.
P3 — scheduler des assets et préparation active, report de warm-up optionnel; mesurer avant/après. Ne passer au chargement partiel des salles qu'après adaptation sûre de Journey.
P4 — transitions, redémarrage, retour accueil, restauration contexte et recovery (Game Over uniquement si défini). Décider avec l'auteur si mini-monde complet à chaque transition ou compact pour chargement instantané. Garder pas de reload inutile.
P5 — minification Vite, analyse du bundle complet, qualification sur Firefox/Chromium et PC faible, flag de retour au boot historique le temps de valider. PR de merge uniquement après tests et validation graphique.

## 7. Tests obligatoires et critères d'acceptation

Autonome (résultats rapportés lors des itérations, pas des tests CI de la branche) : V77 33/33 captures flash identiques à V76 aux trois résolutions, transfert/relance/dispose Chromium sans erreur, 12 FPS nominal. Régression d'écran noir V65 corrigée V66 (resize dans le même rendu). Son V70 préinitialisé avec fallback geste. Comparatifs précédents microbench JS non assimilables au coût total GPU. Les empreintes des fichiers déposés sont vérifiées; aucun test d'intégration AGI-R n'a encore été lancé sur cette branche.

À automatiser : captures déterministes sans modifier les références (positions/temps/fps/resolution, halo, flash, absorption), comparaison pixel ou tolérance explicitement justifiée; canvas resize sans frame effacée, FPS 12/10/8 sous charge, déplacement stable, audio autorisé/bloqué, état pause/onglet caché, redimensionnement mobile, touche/pointeur capturé, pas de double transfer; abort/retry/reset 10 cycles, aucun callback/AudioContext/Canvas résiduel; événements stale ignorés; démarrage nouvelle partie et reprise valide/migrée/incompatible/absente, confirmation de remplacement, photo/disquette/inventaire, échec IndexedDB, erreur réseau/404/manifest invalide, échec WebGL, perte/restauration contexte avant/après ready, retour menu, restart/transition et rollback. Tester que gameplay ne progresse pas avant transfert. Tests Studio/Lab et architecture inchangés.

Exécuter npm run typecheck, npm run lint, npm test, npm run build, npm run budget:game, npm run budget:parts, npm run audit:imports, npm run test:e2e (Node 24 et dépendances lockfile du dépôt). Tester dist publié en sous-chemin /AGI-R/. Aucune suppression de test existant pour masquer une régression.

Benchmark A/B ancien boot vs Neural Boot sur même campagne, navigateur et profil : cache froid/chaud, min. 5 répétitions, Chromium/Firefox, CPU bridé et vrai PC faible. Mesurer temps navigation→première image boot, premier contrôle, choix→premier frame jouable, prêt→transfert (séparer temps d'interaction volontaire), chargement total, frame gaps p50/p95/max, longs blocages >50 ms, CPU par seconde, heap/pic mémoire total si API disponible, contexte WebGL, nombre de requêtes et poids total gzip. Budget provisoire boot ~26 ko gzip HTML complet, objectif ne pas augmenter coût total au-delà de l'ajout justifié; cible rendu 12 FPS avec dégradation jusqu'à 8 FPS (pas garantie sous blocage synchrone), pas de régression fonctionnelle ou visuelle. Seuil chiffré de surcharge à décider à partir de baseline du vrai PC, pas d'affirmation de gain avant mesure.

## 8. Consigne à Codex

Travailler sur feature/neural-boot-v77 ou branche enfant; commencer par vérifier les deux blobs et lire les fichiers actuels (main a pu évoluer). Mettre à jour ce plan si un symbole a changé. Implémenter par commits testables, garder le visuel V77 et le mode de chargement historique comme secours jusqu'à qualification. Ne pas merger main, ne pas augmenter le plafond de budget, ne pas inventer de ready, ne pas modifier les sauvegardes/format niveau ni le Studio sans justification. Rapport final : fichiers changés, tests réellement exécutés et résultats, métriques avant/après, limites et décisions restant à valider.
