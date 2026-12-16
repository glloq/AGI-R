# O01a — Contrat commun et architecture de présentation
Révision 0.1, étude préparatoire du lot O01. Référence immuable : df10d44c2c4d7b2f765cc96808fa605441f45ed7. G0 non franchi, G1 non validé. Ce document spécifie des candidats à éprouver, pas des API livrées. Aucun nouveau moteur ni code de production.

## 1. Comparaison des architectures
Critères : fidélité sémantique, simplicité auteur, poids joueur, migration, réutilisation, testabilité. Évaluation qualitative fondée sur O00, pas un benchmark.
| Option | Avantages | Inconvénients | Orientation |
|---|---|---|---|
| A. Graphe universel comme nouvelle source | même apparence pour tout, liberté de composition | troisième représentation persistante, compilation/migration, risques front/niveau et temps, duplication World | écartée pour le socle |
| B. Vues natives séparées améliorées | coût de changement minimal, contrats connus | recherche/navigation et dépendances fragmentées ; difficulté à orchestrer plusieurs ateliers | solution de repli |
| C. Façade d'édition commune sur données natives | recherche, inspecteur et références unifiés ; conserve réactions et fils ; aucun runtime générique | adaptateurs et invalidation à maintenir ; pas de conversion magique entre vues | candidat retenu pour O02 |
| D. Un moteur unique de script ou VM | expressivité | surface de sécurité, coût, déterminisme et migration non justifiés | hors périmètre initial |

C ne signifie pas un graphe exécutable universel. Le modèle Room existant reste l'unique vérité fonctionnelle. Les vues peuvent être combinées sur une même feuille mais ne changent pas la nature des logiques. La façade est un module du Lab, sans import du runtime dans le code de description statique, sans service serveur, sans dépendance de l'export joueur vers l'éditeur.

## 2. Contrats prouvés et points à corriger
- [Room](../../src/content/room.ts#L1492-L1533) : entities/links, objectifs, animations, mémoires, réactions, mouvements, terminaux. Un lien natif = from, to, input ; aucun ID de fil indépendant.
- [LogicLine/LogicOpen](../../src/content/level-logic.ts#L15-L56), [levelLogic](../../src/content/level-logic.ts#L122-L165) et [ruleLine](../../src/content/level-logic.ts#L298-L354) : index transverse existant, clé stable dans sa section ; règle identifiée par to/input. group de réaction est un libellé auteur, groupes graphe calculés sur composantes connexes ([wiringGraph](../../src/content/wiring-graph.ts#L99-L144)). Aucun des deux ne constitue un ID pérenne de feuille.
- [index.ts](../../src/apps/automation-editor/index.ts#L263-L283) : commit natif et écriture de règle atomique ; undo/redo via editor. [L116-L165] préférences locales. Réutiliser commit et validation plutôt que créer historique global parallèle.
- [refusal/connect](../../src/content/wiring-graph.ts#L289-L312) : connect remplace le fil occupant l'entrée ; refusal calcule sur remplacement. La façade doit distinguer ajout de fil et remplacement explicitement confirmé. La validation Room couvre aussi dépendances optiques et réactions (voir O00b). Ne pas prétendre que le helper seul valide tout.
- [commandedInputs](../../src/content/reactions.ts#L403-L431) : map type par entrée, pas un index exhaustif des écrivains ; pour diagnostic, collecter toutes les références et origines (réactions désactivées incluses comme inactives). Ne pas inférer un propriétaire unique par réaction.
- [export](../../src/content/game-export.ts#L61-L96) : retire déjà groups de réaction, piste et dialogue, notes et autres données éditeur. Nouveaux champs nécessitent examen schéma/migration/export ; pas d'ajout opaque au Room strict.
- [WorldEvent](../../src/runtime/world-events.ts#L6-L39) : signal transition, message avec source/correlation, terminal. Ne pas ajouter un bus global de façade ni générer des événements artificiels. Catalogue diagnostic ne couvre pas forcément toute union native (topic). 
- Reprendre preuves O00a/b/c, notamment signalKind ≠ ports.output, état/consigne/résultat, verrous, statistiques non enregistrées et différence pièce/World.

## 3. Modèle de présentation proposé
Un descripteur décrit ce qu'un auteur peut faire dans un contexte, pas un opérateur exécuté par le joueur. Séparer domaine (Monde, Robot, Vue...) et rôle (déclencheur, condition, action, lien, ressource). Le même objet peut avoir plusieurs descripteurs.
Exemple TypeScript conceptuel, noms non imposés ; importer les types natifs existants plutôt que les redéclarer en production.
```ts
type Ref =
  | { room: string; kind: 'entity' | 'reaction' | 'memory' | 'clip' | 'terminal' | 'objective'; id: string }
  | { room: string; kind: 'input'; entity: string; port: string }
  | { room: string; kind: 'message'; name: string };
type Availability =
  | { status: 'available' }
  | { status: 'blocked' | 'unsupported' | 'unknown'; reason: string };

type Choice =
  | { role: 'trigger'; make: () => Trigger }
  | { role: 'condition'; make: () => Term }
  | { role: 'action'; make: () => Step }
  | { role: 'wire-in' | 'wire-out'; signal: SignalType; ref: Ref }
  | { role: 'resource'; ref: Ref };
type Descriptor = {
  key: string; label: string; family: string;
  owner: string; target: Ref;
  availability: Availability; choice: Choice;
  help?: string; evidence?: string;
};
```
Le code est illustratif : Ref à préciser pour terminal programme vs entité, clips, ressources sonores, campagne et capacités ; ne pas coder un type nullable omnipotent. Les descripteurs blocked/unknown ne produisent pas d'action exécutable : union finale à raffiner pour le garantir. make peut réutiliser Choice.make natif et doit valider cible, paramètres et révision au commit. Les valeurs d'édition doivent être des unions discriminées typées, pas unknown ni expression JS auteur. Préférer champs natifs (mechanismFields, properties, objectActions/Triggers/Terms, terminalTargets, palette) et adaptateur fin par famille.
 
| Couche | Contenu | Interdit |
|---|---|---|
| Source | Room, ressources, référentiels natifs | duplication des règles ou états |
| Index | projection levelLogic et index des références/actions par Room | stockage fonctionnel, mutations, surveillance permanente |
| Adaptateur | descripteurs/contextes, validation et factories natives | interprétation de règles, affectation brute de propriété runtime |
| UI | panneaux, vues, sélection, filtres, formulaire, menus | source de vérité concurrente |
| Commit | candidat Room entier validé par editor.commit, undo natif | commits partiels, remplacement silencieux |
| Test | lecture snapshot du World/Session, forçage natif temporaire | modifier document de création, inventer résultat |
| Joueur | code et export existants | dépendance éditeur/descripteurs |

Mise en cache proposée : par révision du document et contexte de sélection, index Maps par ID/entrée ; invalidation lors de commit/undo/redo/changement de Room, contrôle de révision avant appliquer une action différée. Ne pas reconstruire catalogue sur chaque frame ; valeur live lue à la demande en mode Tester, rafraîchissement borné indépendant de simulation. Bench à prévoir, aucun gain chiffré sans mesure.

## 4. Sémantique et règles de compatibilité
| Rôle | Sémantique native | Représentation UI |
|---|---|---|
| État | bool/nombre propagé, ou lecture native | valeur, unité, source, tick ; état lisible ne signifie pas sortie |
| Événement | instant (front, activation, message, terminal...) | symbole déclencheur, horodatage, source ; pas fil continu |
| Condition | prédicat Term, lecture au moment natif | phrase et valeur observée, statut inconnu si non accessible |
| Action | Step ordonnée, éventuellement parallèle, garde native | verbe, paramètres, cible, résultat si observable |
| Fil | sortie déclarée → entrée typée, état continu | ligne typée, propriétaire, remplacement explicite |
| Ressource | ID clip/son/image/terminal etc. | sélecteur + accès atelier ; pas payload dans un fil |
| Mémoire | flag/counter/steps Room ou variable terminal distincte | portée, valeur initiale, état, reset selon contrat |

Bool/nombre uniquement dans le câblage actuel. Comparaison explicite pour nombre→bool ; bloc Valeur pour bool→nombre. Texte, enum, image, son restent paramètres/références natifs. Événement et état peuvent être présentés côte à côte mais jamais implicitement convertis. Réaction sur activation ≠ lien d'état : un bouton peut déclencher une ouverture durable ; plaque tant que = suit la présence, fermeture au relâchement. Exemple : animation.start en trigger = front, follow = niveau. Conversion automatique interdite sauf équivalence démontrée par tests et aperçu.

## 5. Opération d'édition et diagnostic
Protocole candidat : résolution Ref sur révision courante → choix compatible et raisons d'exclusion → construction de candidat via helper natif → validation native Room et dépendances → aperçu si remplacement/remappage/destruction → un commit/undo → reconstruction de l'index. Aucune mutation si refus. Si révision changée, recalculer la disponibilité et demander confirmation si conséquences modifiées. L'édition d'un champ natif reste dans son atelier ; si contrôle réutilisé dans inspecteur, même validation et source. Tester ne réutilise pas ce flux pour forcer le jeu : action test via API native.
 
Arbitrage : pas de priorité numérique universelle. Fil et réaction ne pilotent pas la même entrée selon schéma ; remplacement de fil explicite ; plusieurs réactions peuvent viser une entrée, les conflits temporels sont à afficher et à étudier, pas à interdire arbitrairement. Animation/fil avertissement natif dernier écrivain ; propriété non disponible = raison native. Lock none/move/all combiné par World ; session vue retenue distincte ; arrêt réaction ≠ annulation. Commande refusée collision peut être réessayée par runtime, ne pas annoncer un résultat avant confirmation. 
Diagnostic gradé : ERROR (schéma/refus certain), WARNING (conflit ou dépendance suspecte), INFO (ressource non utilisée/port optionnel), UNKNOWN (retour non observable). Donner origine, cible, lien atelier et correction possible. Ne pas affirmer impossibilité d'une énigme sur analyse statique seulement.

## 6. Candidats de structure source (à vérifier en O03/O04)
`src/apps/automation-editor/` : façade, catalogue/palette, sélection, onglets, inspecteur, projection et test UI. `src/content/` : uniquement helpers purs et partagés réellement nécessaires, pas import UI. Pas de nouveau dossier runtime par défaut ; toute extension (p. ex. son direct ou HUD) ADR distinct avec coût et export. Conserver GraphView Canvas et plan natif. Préférer petits adaptateurs typés par domaine à une classe universelle. Les noms et emplacements restent proposés, à confronter à l'organisation native.

## 7. Gate O01
G1 reste NON VALIDÉ : O00 ne couvre pas tous les ports, baseline UX/matériel non obtenue, choix non éprouvés avec auteur. Le contrat ci-dessus est la base de travail de O02 et de [O01b](O01b-feuilles-modules-portees.md). Pas de migration ni code avant validation. Tests de contrat proposés dans 05-validation.
