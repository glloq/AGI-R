# O01b — Feuilles, sous-nœuds, modules et portées
Révision 0.1, proposition pour étude O02/O08. Source df10d44c2c4d7b2f765cc96808fa605441f45ed7. Aucun changement de modèle Room.

## 1. Séparer quatre concepts souvent confondus
| Concept | Rôle | Effet sur le jeu | Orientation |
|---|---|---|---|
| Feuille | vue de travail enregistrée, filtre/références à des logiques | aucun | priorité |
| Cadre | organise des blocs dans une vue, couleur/label | aucun | priorité |
| Sous-nœud visuel | projection repliable de membres et connexions de bord | aucun, mêmes nœuds natifs | priorité O08 |
| Modèle de copie | recette à instancier avec références remappées | crée des données natives | après navigation et regroupement |
| Module partagé exécutable | définition commune, instances, paramètres et état | nouveau contrat potentiellement lourd | différé jusqu'à preuve du besoin |

Comparaison : stockage du graphe universel avec feuilles propriétaires (risque duplication/synchronisation) ; projection uniquement des composantes connexes (peu de contrôle auteur, groupe peut changer si fil ajouté) ; feuilles nommées par références (candidat retenu, aucune copie runtime). Un sous-nœud peut exposer plusieurs ports visuels, mais chaque port correspond à une connexion native individuelle. Il ne rend pas le mécanisme natif multi-sorties.

## 2. Identité et organisation des feuilles
Le Room du document est l'autorité. Une feuille possède un ID éditorial stable (indépendant du titre et des groupes calculés), un titre, un filtre de périmètre (global du Room / pièce de plan / sélection / vue d'une logique), des références typées. Ne pas utiliser nom de pièce ou position comme ID de fonction. Références de réaction = room/id ; règle = room/to/input ; entité = room/id ; groupe calculé = liste dérivée, jamais référence persistante seule.
 
Exemple conceptuel :
```ts
type Sheet = {
  id: string; title: string; room: string;
  scope: { kind: 'room' } | { kind: 'plan-room'; id: string };
  members: readonly Ref[];
};
```
Pas de schéma nouveau imposé. Étudier support éditorial existant avant ajout de métadonnées ; si absent, proposer champ optionnel versionné dans données d'édition natives et retrait explicite à l'export. Le Room strict ne tolère pas un champ arbitraire. État de vue (zoom, pan, onglets ouverts, volet, recherche) local par document+feuille, non persistant gameplay ; titre/organisation partagés dans document d'auteur si validé. Pas de sauvegarde parallèle du niveau.
 
Même logique référencée depuis plusieurs vues : édition unique, modification visible partout, pas deux propriétaires. Les feuilles Auteur listent seulement celles créées par l'auteur ; les composants calculés, systèmes et ressources natives restent sous Système/Arbre ou dans vue Niveau. Une feuille ne définit pas la durée de vie de ses automatismes. Par défaut global = tout le Room actuel, campagne est distincte. Fermeture d'onglet ne supprime ni feuille ni logique ; réouverture restaure zoom/pan/selection si référence valide. Supprimer la feuille retire la présentation uniquement ; supprimer des logiques = action explicite séparée avec impact/undo.
 
Déplacement d'une pièce : ne pas changer les IDs ni remapper par nom ; signaler référence disparue et permettre réparation. Les objets couvrant plusieurs pièces, en coulisses, sans pièce ou mobiles ont une affectation éditoriale explicite ; éviter recalcul permanent par position du robot.

## 3. Sous-nœud visuel : interface calculée
Membres = ensemble d'entités/blocs du graphe natif dans un seul Room, pas de réécriture du câblage. Pour chaque lien natif :
- source et destination internes : caché lorsque sous-nœud replié ;
- source externe, destination interne : entrée visuelle clé destination/port, source externe visible ;
- source interne, destination externe : sortie visuelle clé source, fan-out natif conservé ;
- extérieur↔extérieur : inchangé.
Type, identité et état viennent de la connexion native. Exposer plusieurs entrées distinctes si un signal externe pilote deux ports internes, sauf présentation groupée explicitement réversible. Une sortie peut représenter plusieurs destinations ; débrancher choisit la destination, pas suppression globale ambiguë. Ports liés jamais masqués de manière à rendre un fil inaccessible ; port non relié exposable uniquement si valide. Interdiction des appartenances ambiguës à deux sous-nœuds repliés simultanément ; cadres imbriqués à étudier, cycles d'appartenance interdits. Pas de récursion fonctionnelle.
 
Exemple : bouton B → temporisateur T → ET A → porte P, capteur C → A. Groupe T/A : entrées B→T.in et C→A.b ; sortie A→P.in. Ouvrir le groupe montre les mêmes références ; dégroupage restaure exactement entities/links. Déplacer/replier groupe ne change pas la géométrie des objets 3D ni leur état.
 
Modal sur double clic ou clic d'ouverture, bouton ouvrir dans onglet ; retour au cadrage parent. Si sélection incomplète coupe un cycle avec mémoire, projection ne doit pas introduire boucle combinatoire ni changer l'ordonnancement. Regroupement puis dégroupement = identité du Room fonctionnel (hors métadonnées). Tester groupe vide, singleton, multi-sortie visuelle, fan-out, fil traversant, port optionnel, membre supprimé, undo/redo.

## 4. Réutilisation : partir du natif
[duplicateMontage](../../src/content/wiring-copy.ts#L35-L88) copie descendants et liens internes, conserve fils entrants externes, abandonne fils sortants externes pour ne pas voler une entrée ; refuse contrôleur animation déjà unique et dépassement des limites. [retargetReaction](../../src/content/reaction-retarget.ts#L21-L71) copie une réaction vers objets de même mécanisme et remplace les champs entity (y compris structures imbriquées), pas toutes références de mémoire, messages, clips ou terminaux. Les mémoires éventuellement partagées doivent être explicites. Ne pas vendre la copie native comme une instance isolée générale.
 
Candidat modèle de copie : inventaire des membres et références externes typées → choix cible et prévisualisation → remappage exhaustif des références dépendantes → nouveaux IDs pour état privé → validation atomique → insertion de données natives, sans interpréteur. Distinguer « lier à existant » vs « dupliquer indépendant ». Refuser référence non résolue, cible incompatible, collision de port, limite atteinte ; pas de nom magique. 
- O08a sous-nœuds visuels et copier/remapper dans même Room.
- O08b modèle paramétrable de copie (si tâches UX justifient), étude dépendances et ressources.
- O08c instances partagées liées à une définition : différé ; comparer expansion à l'édition vs expansion à l'export vs runtime natif. Pas de synchronisation rétroactive silencieuse ni double exécution ; migrations et coût nécessaires.
 
Pour éviter effets cachés, afficher entrées lues, sorties commandées, mémoires privées/partagées, ressources référencées, limites après duplication. Une nouvelle instance indépendante ne doit pas conserver involontairement la mémoire/cible du modèle. La copie native qui conserve un lien entrant le dit clairement.

## 5. Portée et durée de vie
| Échelle | Identité | Exécution / persistance |
|---|---|---|
| Pièce du plan | id dans floorPlan du Room | découpage UI/spatial, pas World autonome |
| Room / niveau jouable | Room.id / World | réaction, lien, mémoire, message local selon modèle |
| Campagne | Journey + Room.id | worlds conservés, capacités acquises, variables terminal game et checkpoint selon contrat |
| Énigme | group de réaction / organisation auteur | état métier via mémoires/objectifs ; aucun scheduler implicite |
| Terminal | programme + entité, scope session/terminal/game | session oubliée à fermeture selon contrat, terminal/game natifs |
| Sous-nœud | ID d'édition + membres | aucune durée de vie supplémentaire |
| Action | réaction/clip/étape en cours | arrêt et reprise natifs |
| Test | instance de test / vue de trace | forçage transitoire, n'altère pas édition |

[Journey](../../src/runtime/journey.ts#L99-L146) et [L304-L355] : checkpoint, passage et restartActive. Pas de bus direct inter-World démontré ; distinguer liens entre pièces du même Room (fils et messages natifs) et communications campagne (mécanismes explicitement supportés, à inventorier). Un message nommé dans une autre pièce n'est pas forcément global. Table Signaux doit indiquer scope, émetteurs, récepteurs, nature (état/instant), type et usage. Pas de transmission des valeurs par un bus UI. Raccourcis vers autre feuille = navigation seulement.
 
## 6. Vue cible et validation
Auteur : niveau global → pièces → feuilles → sous-nœuds, avec liens vers même logique plutôt que duplication ; fermer via croix hover/focus, breadcrumb, historique retour, onglet modal facultatif. Niveau : carte 2D et dépendances, indicateurs origine/destination entre pièces. Inspecteur feuille : titre, scope, membres, références manquantes, aucune commande « désactiver feuille » qui modifie implicitement le runtime. Modules : paramètres et références, prévisualisation copie et nombre de ressources créées.
 
Pour O02 : comparer filtres natifs seuls, feuilles explicites, feuilles + sous-nœuds ; mesurer tâche « retrouver qui agit », « isoler une énigme », « suivre signal inter-pièces », « dupliquer cycle », fermeture/réouverture. Cibles UX-21/22/23 proposées dans 03 ; aucune validation auteur ni implémentation. Gate G1 reste ouvert. 
