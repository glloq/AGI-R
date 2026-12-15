# 01 — Périmètre et contrat de l'orchestrateur

> 15 décembre 2026 — [État des tranches intégrées et points ouverts](../status/2026-12-15-o03-o14.md). Les jalons historiques ci-dessous décrivent la cible. La qualification globale reste ouverte.
Révision 0.1 — cible proposée, à confronter au code en O00.

## Principes sémantiques
Réaction = événement ponctuel, conditions lues au déclenchement, liste d'actions ordonnées/parallelisées selon le modèle natif. Lien d'état = dépendance continue « tant que ». Séquence/animation = ressource existante ou orchestration d'étapes ; ne pas créer un troisième moteur par commodité graphique. Un fil n'est pas une impulsion. Une action ne doit pas être rejouée à chaque frame.

| ID | Domaine | États et événements à étudier | Commandes à étudier | Source d'autorité |
|---|---|---|---|---|
| CAP-01 | Monde / pièces | présence, entrée/sortie, position, visibilité, collision, alimentation | afficher, activer, verrouiller, réinitialiser | Construire / registre scène |
| CAP-02 | Mécanismes | capteurs, poids, distance, course, rotation, fin de cycle, obstacle | portes, vérins, moteurs, convoyeurs, préhension, AGV | mécanismes natifs |
| CAP-03 | R-01 physique | batterie, recharge, position, mode, chute, objet porté | déplacement, rotation, recharge, remise en place, équipements | contrôleur robot |
| CAP-04 | R-01 capacités | installé, débloqué, autorisé, disponible ; usage ponctuel | déblocage durable, autorisation temporaire, lampe, zoom, photo, pince, disquette | capacités natives |
| CAP-05 | Joueur | appui/relâchement, regard, interaction, temps, tentatives, inactivité | autorisations, tutoriels, prise/restitution contrôle | contrôleur joueur |
| CAP-06 | Vue caméra | mode, cible, FOV, position, transition, contrôle | plan, suivi, zoom, verrou, retour joueur | caméra / Animer |
| CAP-07 | HUD et écran | visibilité, cible, message actif, choix | objectif, réticule, icônes, sous-titres, flash/fondu/confettis | interface native |
| CAP-08 | ZIA / terminaux | connexion, choix, message reçu, émotion, indice | dialogue, expression, moustache, regard, réponse conditionnelle | terminal / ressources ZIA |
| CAP-09 | Énigmes | code, séquence, comptage, tolérance, spatial, optique, méthode de résolution | démarrer, valider, réarmer, échec | logique auteur + capteurs |
| CAP-10 | Sons | état lecture, fin, source | jouer, boucle, arrêter, volume, spatialisation | Sons |
| CAP-11 | Animations | début, fin, progression, interruption | jouer, pause, reprise, vitesse, inversion, arrêter | Animer |
| CAP-12 | Progression | objectifs, pièce, checkpoint, temps, erreurs, capacités, secrets | valider, récompenser, reprendre, terminer | niveau / sauvegarde |
| CAP-13 | Données | bool, nombre, texte, enum, référence, événement | mémoire, message, compteur, étape, comparaison | modèle logique natif |
| CAP-14 | Effets environnementaux | lumière fonctionnelle ou décorative, matériaux, ambiance | réglages autorisés et références d'effets | rendu / monde |
| CAP-15 | Export | dépendances, versions, état initial | compilation/normalisation si nécessaire | pipeline export existant |

Tous les ports ci-dessus sont des **besoins**, pas une déclaration de disponibilité. O00 doit transformer ce tableau en inventaire par port : ID stable, fichier:ligne et commit, propriétaire, sens, type/unité, valeur initiale, lecture/écriture, événement vs état, validation, politique de commande, coût, simulation, statut EXISTANT/EXPOSABLE/À DÉVELOPPER/NON RETENU, test associé. En cas de port indisponible, UI explicite et non fonctionnelle, pas de simulation présentée comme réelle.

## Contrat cible à étudier (pas un schéma imposé)
```ts
type PortDescriptor = {
  id: string; label: string;
  role: 'state' | 'event' | 'command';
  type: 'boolean' | 'number' | 'text' | 'enum' | 'resource' | 'void';
  unit?: string; constraints?: unknown;
  owner: string; scope: string;
  availability: 'native' | 'planned' | 'unsupported';
  policy?: 'exclusive' | 'lease' | 'combined';
  simulation?: string;
};
```
Le registre existant est la source à réutiliser ; l'adaptateur doit rester fin. Les identifiants de port sont indépendants des traductions et des noms des objets. Ressources et animations passent par ID, pas par copie des données. Distinguer état actuel, consigne, événement et résultat d'une action.

## Arbitrage et cycle de vie
Règle existante : une entrée, un seul maître (guide 42). Préserver cette règle par défaut. Étudier un mécanisme explicite de possession temporaire pour caméra/contrôle, avec restitution sur fin, annulation, erreur, reset, sortie de pièce et changement de niveau. Pas de priorité numérique arbitraire globale ni de contournement implicite. Une politique cumulative n'est possible que si le système natif la définit. Distinguer autorisation durable et restriction temporaire. Journaliser l'origine d'une commande refusée.

Portées : niveau, pièce, objet, énigme, instance de module, action temporaire. Fermer un onglet ne désactive pas sa logique. Une pièce hors vue peut produire des signaux utiles ; aucune suspension automatique sans analyse de dépendances et preuve d'équivalence. Persistance par le schéma et la sauvegarde existants, pas de localStorage parallèle pour les données du niveau. Le local peut retenir l'état de présentation uniquement.

## Modules
Cadre = pure présentation ; sous-nœud = regroupement avec interface explicite ; fonction pure = sans état ; instance de module = paramètres, état indépendant, références remappables. Étudier compatibilité avec réactions et câblage natif avant stockage. Ports raccordés non supprimables sans transaction explicite. Conversion entre représentations uniquement si réversible/exacte.

## Points ouverts
- Portée réelle des commandes et capacités R-01, ZIA et effets HUD.
- Format de définition des modules et stratégie de migration.
- Signaux distants : références natives vs bus nommé ; portée et persistance.
- Compatibilité du mode Séquence avec Animer et réactions parallèles.
- Politique exacte de reprise sur conflit et d'arrêt d'action.

## Révision O00 — 0.2
[Audit détaillé](O00-audit.md) et [catalogue des 63 types](O00-catalogue-ports.md). Le contrat proposé au § précédent est une **interface de présentation**, pas une extension automatique du modèle. Câblage = bool/nombre, sortie unique par mécanisme ; événements, texte et ressources passent en priorité par les réactions, messages et paramètres existants. RobotCapabilities est l'autorité : source start/disk/off, known/acquired/faulty/suspended/inUse, status et HUD distincts, ops reveal/hide/fault/repair/disable/enable/grant. Ne pas remplacer par les booléens V15. Reuse du bus WorldEvent, ReactionHost, termHolds, levelLogic, SignalGraph et du pruning existant. Les hypothèses de ports non vérifiées restent X/? dans O00 ; les nouveaux types de fils exigent une étude justifiée et une compatibilité démontrée.

## Révision O00b — 0.3
Le contrat doit distinguer état propagé, consigne, demande, résultat et override test ; les refus de collision peuvent être retentés par Reactions, aucune boucle de retry ajoutée. Politique fil vs réaction validée, conflit animation/fil actuellement averti ; ne pas supposer exclusivité universelle. Verrou natif max(none,move,all) de capsule/animation/réaction, exceptions dans World.apply ; arrêter n'annule pas les commandes passées. RobotBody/World, RobotCapabilities et session sont trois autorités distinctes. Les statistiques sont conditionnelles à l'enregistrement, lues avant mise à jour en fin de tick ; zéro absent est ambigu. Les 12 propriétés animation exposent domaine/impact/contraintes natifs ; objectifs tolérance numérique déjà native. Portée pièce du plan ≠ World de campagne. Voir [O00b](O00b-autorites-runtime.md).

## Révision O00c — 0.4
Réutiliser mechanismFields/Traits/Summary, reactionWords et wiringPalette/Graph. Distinguer signalKind (état lisible), ports.output (sortie câblable) et événement. La sortie convoyeur indique présence et non marche. Audio : action native sound limitée aux 13 animationCues ; les variantes son-* nécessitent étude de contrat et export avant exposition directe. Terminaux : 14 événements, 16 ordres, 9 stratégies, variables session/terminal/game ; ne pas rééditer leurs dialogues ni dupliquer le bus. Catalogue et bornes dans [O00c](O00c-mecanismes-ressources.md). Respecter 500 entités/150 liens par Room et limites natives de chaque moteur.

## Révision O01 — 0.5
Voir [contrat O01a](O01a-contrat-orchestrateur.md) et [organisation O01b](O01b-feuilles-modules-portees.md). Choix proposé : façade UI typée, index dérivé et factories natives ; Room seule vérité, editor.commit atomique, pas de nouveau graphe persistant fonctionnel. Distinguer état, événement, condition, action, fil, ressource, mémoire. Clé règle room/to/input ; ID feuille indépendant du groupe calculé. Remplacement fil explicite (connect remplace nativement), validation complète, aucune mutation partielle. Sous-nœud visuel sans effet gameplay, ports de bord natifs ; modèle de copie/remappage avant instance partagée. Scope pièce plan ≠ World ; pas de bus inter-World présumé. Métadonnées auteur séparées, migration/export à étudier. G1 non validé.

## Révision O02a — 0.6
Aucun changement des contrats natifs. Maquette [O02a](O02a-comparatif-ui-ux.md) compare trois projections d'une configuration simplifiée (reaction/wire), pas trois moteurs. Façade C reste candidate, préférer intention déduite du contexte lorsque non ambiguë, sans conversion implicite. Ne pas déduire de gain runtime ni existence de port des neuf tests maquette. O02b élargit aux domaines robot, caméra, ZIA, cycles et ressources.

## Révision O02b — 0.7
Contrat natif inchangé. Le prototype [O02b](O02b-hybride-contextuel.md) filtre événements/états et actions de la fixture ; ne pas assimiler le modèle maquette à Room. Stat non enregistrée traitée comme indisponible dans simulateur = cible proposée, à raccorder à autorité réelle (lecture native 0 si absente). Réaction multi-actions ordonnée et lien continu distincts ; réaffectation porte à cible compatible avec source partagée, aucun état privé. Refus de conflit maquette conservateur, validation réelle demeure editor.commit/Room. Carte repliable ≠ sous-nœud à ports.

## Révision O02c — 0.8
Prototype complémentaire à O02b, non intégré. Fils bool/nombre, projection groupe avec frontières et fan-out, copie/remappage de blocs et états privés ; séquence compacte et chronogramme à la demande. Les 9 types et leur comportement sont des fixtures, non le catalogue natif. Le refus de tous les cycles dans la maquette ne remplace pas signalOrder ; la copie ne couvre pas mémoires de réaction, clips, ressources ou World. Ne pas créer de GRAFCET supplémentaire. Conserver Room et les moteurs natifs. [Rapport](O02c-cablage-modules-cycles.md), [synthèse](O02-synthese-cible.md).

## Révision O02d — 0.9
[Consolidation](O02d-consolidation-native.md) : distinction vue fonctionnelle/native, provenance Auteur/Système/autre atelier/non classée ; aucune logique historique masquée. GraphView utilise une sortie par WiringNode : projection groupe avec ViewPort→NativeEndpoint à étudier O08, pas de groupe runtime. Coordonnée de dessin ≠ entity.position. write(rule)/writeStack et editor.commit sont le chemin réel de câblage ; préserver validations. O03a/b UI sans changement schéma ; métadonnées persistantes O03c après étude et export. Aucune qualification de nouveau port ni modification moteur. [Plan](O03-plan-integration.md).

## Passation Codex — 0.10
Choix recommandé : façade hybride sur Room et moteurs natifs, projection graphique et métadonnées auteur séparées, pas de VM/bus/ports fictifs. [Passation](07-passation-codex.md) fixe l'ordre des travaux et les replis. Les capacités CAP non confirmées restent des besoins à auditer par tranche ; aucun nouveau port déclaré existant. Ne pas interpréter le choix technique délégué comme une qualification runtime.
