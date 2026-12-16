# O00c — Mécanismes, ressources et ergonomie de sélection
Date : 2026-12-15. Référence immuable : b28f483bda0a0c5e7cac534d69360afcf0d779ac. Audit statique complémentaire. Les interfaces décrites comme candidates ne sont pas des ports natifs nouveaux. Aucun changement de production.

## 1. Réutiliser les métadonnées existantes
| Source | Responsabilité | Exploitation envisagée |
|---|---|---|
| [room.ts](../../src/content/room.ts#L596-L719) | ports bool/nombre, drapeaux delayed/interactive, ordre signal | connecteurs et validation native |
| [mechanism-fields.ts](../../src/content/mechanism-fields.ts#L11-L60) | registre exhaustif des champs : unité, borne, pas, aide, visibilité conditionnelle, custom/elsewhere | inspecteur commun et lien atelier, pas de copie des limites |
| [mechanism-traits.ts](../../src/content/mechanism-traits.ts#L10-L95) | état initial des sorties détenues par mécanisme, indications fonctionnelles, rotations | valeur initiale, sémantique et rendu |
| [mechanism-summary.ts](../../src/content/mechanism-summary.ts#L69-L83) | inputRange, résumé de réglage | indication d'unité et de plage ; texte indicatif, non validation numérique universelle |
| [reaction-words.ts](../../src/content/reaction-words.ts#L45-L142) | objectActions/Triggers/Terms, commandableInputs, linkedInputs | choix par intention, verbes natifs et exclusion des entrées déjà câblées |
| [wiring-palette.ts](../../src/content/wiring-palette.ts#L41-L152) | palette, placement insert/append/free | suggestions de blocs compatibles et insertion transactionnelle |
| [wiring-graph.ts](../../src/content/wiring-graph.ts#L78-L99) | entrées secondaires et graphe | ports secondaires repliés ; préserver ports utilisés |
| [wiring-graph.ts](../../src/content/wiring-graph.ts#L289-L309) | refusal/connect/disconnect | validation de raccordement existante |

Point important : signalKind renvoie output ou inputs.in (room.ts L685–688). Un état lisible dans une condition n'est donc PAS nécessairement une sortie câblable (la validation d'un lien exige ports[source].output, L1676–1685). Ne pas afficher un port de sortie inventé pour lamp/light/exit/etc. Un état initial fourni par mechanismTraits n'est pas le défaut d'une entrée : ne pas confondre consigne, état propagé et initialisation du mécanisme. Les champs custom/elsewhere renvoient à leur atelier propriétaire. Les unités présentées par mechanismFields peuvent être converties (radians↔degrés, fraction↔pourcentage, L248–256).

## 2. Catalogue métier ciblé
Les lignes ci-dessous complètent, sans remplacer, les 63 déclarations de ports de O00a. E = sémantique documentée dans source ; le test individuel par port reste à faire. Aucune valeur arbitraire issue de V15.

| Mécanisme / port | Sémantique / garde et unité | Initial / défaut si établi | Choix UI |
|---|---|---|---|
| door.in, out | bool, commande et état ouvert/fermé ; collision peut refuser ; seconds est durée visuelle | seconds absent 0,8 s ; ne pas assimiler à durée physique | Ouvrir/Fermer, état séparé, avertir durée visuelle |
| conveyor.in/reverse/speed/out | marche, inversion, vitesse m/s −3..3 ; sortie = présence sur bande, pas marche | on true, accélération 2 m/s² (0,1..20), approach facultatif 0,3..5 m | afficher présence et marche/consigne distinctes ; vitesse réelle via World.beltSpeed candidate |
| elevator.in/out | mode signal/cycle/auto, sortie plateforme en haut | trait initial false ; course 0,05..10 m, vitesse 0,05..5 m/s, pause 0..30 s | préciser mode et fin haute ; ne pas inventer fin basse |
| capsule.out | ouverte ; charging/charged sont déclencheurs séparés | start false, full, ouverture 1,6 s, recharge 8 s, réserve 100000 unités | événement et état distincts ; pas de commande directe recharge |
| slider.in | nombre = position/crans ; travel en m, positions peuvent définir table | selon positions et configuration | « Cran » plutôt que mètre arbitraire |
| articulated.value/in | nombre 0..1, bool ; effet exact à vérifier | selon config modèle | normaliser, ouvrir atelier modèle |
| mirror.in/tilt | positions/crans, tilt second axe si cardan | configuration de positions | n'exposer tilt qu'avec condition appropriée, vérifier runtime |
| lens/splitter/prism/aperture.in | positions ; optique fonctionnelle | selon positions | signal ≠ angle/diamètre direct |
| receiver.out | détection bool, couleur et seuil concentration 0..16 | seuil absent 0 | indication de cause via detectorReason à vérifier ; pas mesure RGB inventée |
| light / light-sensor | commande bool / détection bool ; capteur peut voir lampe/photoprojection selon config | lumière non liée conserve on, capteur trait false | différencier intensité décorative et état fonctionnel |
| security-camera.in/out | alimentation optionnelle / R-01 vu ; portée 0,5..20 m, balayage et occlusion | trait false ; range 4 m, period 8 s | capteur industriel ≠ caméra joueur |
| printer.in/out | front montant, imprime une fois, sortie imprimé | false ; 3 s, plage 0,5..30 | action impulsion + état terminé |
| speaker.in/out | front montant ou interaction, message et notes ; sortie parle | false ; durée min 4 s (1..30) | parler/annoncer, état parlant ; mélodie dans Sons |
| count.up/down/reset/out | fronts up/down, reset niveau, valeur bornée/wrap | min 0 max 9, plage −999..999 | afficher valeur et limites |
| counter.out | compteur d'appuis à seuil, bool | false ; 2..32 appuis | distinct de count numérique |
| signal-timer.in/out | hold/pulse/repeat, 0,1..120 s ; repeat sans lien fonctionne | mode hold, sortie false | choix intentionnel et chronogramme |
| latch.set/reset/toggle/out | set/reset niveaux, toggle front | initial false | distinguer niveau/front |
| tick-delay.in/out | bloc retardé, initial configurable | false | délai de tick, pas temporisation secondes |
| sequence.a/b/c/reset/out | ordre 2..16 entrées A/B/C, bool | false | configuration native ; pas de bloc parallèle |
| and/or/xor | entrées a,b requises ; c,d comptées seulement liées ; OR seuil | OR au moins 1 si absent | montrer 2 ports par défaut, ajouter les optionnels |
| compare.in/with/out | nombre et comparaison ; with facultatif remplace constante selon mode | selon configuration | utiliser comparateur natif |
| selector/step-button/crank/lever.out | numéro de cran | 1 | liste de choix native |
| keypad.out | nombre validé, 1..6 chiffres au plus | 0 | pas de chaîne de code numérique dans le fil |
| game-state.out | started/complete/objective | false | utiliser objectif natif |
| animation.start/stop/reset | fronts montants en mode trigger ; follow suit start | mode trigger | états et impulsions distingués |
| animation.pause/enable/reverse/speed/progress/out | commandes niveau, vitesse facteur, progress 0..1 si lié, sortie joue | false en sortie | consigne ≠ lecture progression ; speed 1 = normal |
| animation-state / animation-value | running/done/paused/waiting/error/loop/channel ; progress/time/step/loops/channel | false / 0 | exposer un canal ou état par mécanisme natif |

Sources : [room.ts L92–145](../../src/content/room.ts#L92-L145), [L270–367](../../src/content/room.ts#L270-L367), [L510–592](../../src/content/room.ts#L510-L592), [mechanism-fields](../../src/content/mechanism-fields.ts#L60-L244), [traits](../../src/content/mechanism-traits.ts#L21-L95), [inputRange](../../src/content/mechanism-summary.ts#L69-L83). Les types non détaillés ici restent couverts au niveau schéma par O00a ; ne pas déclarer leur comportement intégralement vérifié. Les valeurs UI de configuration ne constituent pas toutes des bornes d'entrée runtime. Coût CPU par type non mesuré.

## 3. Audio : intégration par intention, pas moteur son parallèle
Sources : [sound-bank.ts](../../src/content/sound-bank.ts#L16-L90), [sound-cues.ts](../../src/content/sound-cues.ts#L1-L34), [animation/cues.ts](../../src/content/animation/cues.ts#L1-L5), [sound-loops.ts](../../src/content/sound-loops.ts#L1-L11), [audio-profiles.ts](../../src/content/audio-profiles.ts), [sound-compile.ts](../../src/content/sound-compile.ts#L24-L105), [sound-export.ts](../../src/content/sound-export.ts#L89-L155).
- 14 cues dans CUES ; 13 dans animationCues (chime absent). Réactions/terminaux/animations acceptent cette dernière liste, PAS les VariantId son-*. Ne pas présenter « tous les sons » comme jouables par action sound native.
- Variantes de banque synth/zzfx/sample/composite, références stables, assignations d'événements et de matériaux. Composite : 8 parties, 16 répétitions par partie, 32 hits directs, profondeur max 3 ; validation des cycles et références. Ces caps ne prouvent pas 32 hits récursifs globaux.
- 5 types de boucles synthétisées, limites de voix selon profil ; son spatial et indice fonctionnel gérés côté Sons/jeu. Les sources et la phase machine se règlent dans Sons. Les boucles ne sont pas des fils.
- Choix A : garder action sound(cue) et sélectionner un objet/annonce existant pour le reste (aucun nouveau format). Choix B : ajouter plus tard une action explicite playSound(ref, source?) et éventuellement stopLoop selon besoin mesuré. A retenu comme socle d'étude ; B nécessite contrat runtime, validations, dépendances, remappage/dédoublonnage, export et tests. Ne pas détourner une assignation globale de cue pour jouer une variante arbitraire localement.
- Si B étudié, sound-export collecte actuellement assignations et dépendances composites ; renameSounds ne remappe pas une future action de réaction qui n'existe pas. Faire évoluer les deux ensemble, conserver crédits requis. Pas de payload audio dans graphe.
- Budgets déclarés : ultra-low 8 effets/2 loops/2 Mio PCM ; low-spec 16/4/4 Mio ; balanced 24/6/8 Mio ; standard/free 32/8/16 Mio ; priorité 0 = indice, jamais sacrifié selon politique. Ce sont des plafonds/configurations et non des mesures matérielles. Utiliser rapport soundModules/soundBytes et campaignSoundReport plutôt qu'un compteur parallèle.

## 4. Terminaux : frontière avec ZIA et Automatiser
Sources : [terminals.ts](../../src/content/terminals.ts#L38-L59), [L131-L162](../../src/content/terminals.ts#L131-L162), [L407-L459](../../src/content/terminals.ts#L407-L459), [reactions.ts](../../src/content/reactions.ts#L150-L178), [World.terminalHost](../../src/runtime/world.ts#L793-L842), [Terminals](../../src/runtime/terminals.ts#L16-L82), [TerminalEngine](../../src/runtime/terminal-engine.ts#L326-L364).
- 14 événements terminal dans terminalEvents et 16 ordres terminalOps. Préciser ID du programme et détail éventuel (commande, indice, dialogue, etc.). Ne pas confondre ID programme et ID entité. worldEventTypes recensé précédemment ne doit pas servir de seul catalogue : topic existe dans terminalEvents ; vérifier couverture diagnostic.
- 9 modes de terminal ; 9 stratégies de réception (visual/sound/silent/store/notify/append/interrupt/priority/ignore), priorité 0..9, expiration/cooldown, dedupe, reevaluate, once. Propriétés propres au terminal, pas règle universelle de priorité.
- Variable terminal : flag/number/text, scope session/terminal/game. Défauts false/0/'' ; scope terminal par défaut. Les variables game sont partagées par terminaux qui déclarent le même ID ; ce n'est pas un bus de fils entre mondes. Mémoires d'Automatiser distinctes.
- L'hôte World relie mémoire, objectifs, clips, signal, disque, capacités, messages et global. Le bus est filtré par les abonnements ; un terminal n'entend pas ses propres messages. Traitement au tick suivant, engine.step seulement si busy. La sortie d'un terminal ordinaire n'est pas équivalente à celle d'une console AI.
- UI : actions « Faire dire », « Lancer dialogue », « Débloquer indice », « Activer commande », « Changer mode », etc. sélecteurs filtrés sur les cibles du programme. Lire l'état et la file d'attente via view/diagnostic natifs, ouvrir dans ZIA. Ne pas rééditer le graphe de dialogue dans Automatiser. Ne pas assimiler dialogue de terminal et message de ZIA.
- Diagnostic natif : 400 entrées bornées et activées à la demande ; file 16 selon TERMINAL_LIMITS, historique UI au plus 200, perStep 64. Préférer un agrégateur de trace en mode test, sans historique permanent additionnel.

## 5. Proposition de palette : deux niveaux, orientée intention
Hypothèse pour O02, à comparer avec les catégories V15. Niveau 1 : contexte de création (Quand / Seulement si / Faire / Relier), niveau 2 : familles métier. Le graphe avancé conserve ses familles et placement actuels. Pas de bouton inactif présenté comme fonction réelle.
| Famille | Exemples | Destination |
|---|---|---|
| Monde | choisir porte, zone, capteur, convoyeur | action/condition/port selon contexte |
| Logique et temps | comparer, combiner, attendre, mémoire, séquence | natif wiring-palette ou réaction |
| Robot et joueur | capsule, capacité, commande, statistiques | natif World/Reaction/Session selon exposition |
| Vue et scène | plan, restitution, animation, mouvement | réaction + Animer |
| ZIA et terminaux | dire, choix, message reçu, indice, mode | réaction + atelier ZIA |
| Sons | cue, annonce, objet sonore | réaction/objet + Sons |
| Progression et données | objectif, mémoire, message, variable terminal référencée | moteur propriétaire |
| Organisation | groupes/feuilles/module candidat | UI, modèle natif à étudier |

Menu depuis objet/fil/étape en premier ; recherche globale avec filtre de compatibilité et raison d'exclusion. Favoris = références vers action/type, pas clones. O02 doit comparer palette permanente vs contextuelle hybride, nombre de gestes, surface centrale et découverte ; pas d'acceptation auteur à ce stade.

## 6. Limites natives à afficher, pas à repousser sans preuve
Room 500 entités (blocs coulisses inclus), 150 liens [room.ts L721](../../src/content/room.ts#L721) ; réactions 64, mémoires 32, triggers 4, terms 6, steps 48, profondeur 3, threads 16, garde 256 actions/tick/réaction [reactions.ts L28–39](../../src/content/reactions.ts#L28-L39). Animations 64 clips, 32 tracks, 256 clés, 16 caméras [animation/schema.ts L22](../../src/content/animation/schema.ts#L22). Terminaux 16, dialogues 32, nœuds 96, 48 commandes, 24 variables, 16 queue [terminals.ts L38–49](../../src/content/terminals.ts#L38-L49). Ne pas confondre plafonds par liste et totaux globaux. Adapter les benchmarks au schéma : 1000 nœuds hors limite d'un Room, à réserver à vue multi-World ou test synthétique séparé. Afficher les compteurs avant limite, ne pas interdire une édition légitime par budget inventé.
