# ADR 0087 — HUD des capacités du robot et états dynamiques des capacités

Date : 2026-12-05. Statut : accepté. Implémenté et testé (unitaire, navigateur en rendu logiciel). Schéma des salles v40 (additif, migration identité). Non qualifié sur matériel. Révisé le 2026-12-06 : barre en haut à gauche, seulement les capacités que le niveau propose (voir « Révision »).

## Contexte

Demande : une barre d'icônes discrète en bas à gauche, une icône SVG de 28 à 32 px par capacité du robot, dans le style CRT du jeu. Chaque icône montre un état : disponible (vert), active (orange), désactivée (gris), défaillante (rouge), verrouillée (cadenas). Une capacité inconnue du joueur n'apparaît pas. Le survol donne le nom, l'état et la touche. Les états de départ se règlent dans « Réglages niveau » du Lab. Ils changent en jeu par les événements, les terminaux, les disquettes et les mécanismes d'énigmes. Contraintes : HTML/CSS par-dessus le canvas, un sprite SVG partagé, aucune mise à jour dans la boucle de rendu.

Audit de l'existant :
- `content/level-settings.ts` résout déjà la **source** de chaque capacité : dès le début, par disquette ou interdite (docs/30 § 3 bis, ADR 0033). Le résultat est `ready`, `locked` ou `off`. Huit capacités ont des gardes réelles dans `World` : `lamp`, `jump`, `camera`, `projector`, `zoom`, `gripper`, `photoMemory`, `notebook`.
- Les modules installés (`acquired`) sont partagés par une visite : World et Journey, avec un instantané.
- `core/bus.ts` fournit un `EventBus` en file, vidé par `flush`. `World.events` l'utilise pour les signaux.
- Les réactions (docs/45) sont le chemin commun des événements, terminaux (`activated`), mécanismes (`turns-on`…), messages et début de niveau.
- Avant ce lot, aucun HUD des capacités : seulement le motif de refus dans la ligne d'état et des boutons désactivés en vue robot.
- Le laser et la transformation n'ont **aucune garde moteur**. docs/30 § 2 interdit de présenter une fonction future comme opérationnelle, et `tests/level-settings.test.ts` refuse `laser` dans le schéma.

## Décision

1. **Un seul propriétaire des états : `runtime/capabilities.ts` (`RobotCapabilities`)**, tenu par `World` (`world.capabilities`). Il réunit :
   - la source (niveau, campagne, défaut) ;
   - les états de départ du niveau ;
   - les modules installés (ensemble de la visite, inchangé) ;
   - les changements faits en jeu (connue, en panne, coupée) ;
   - ce qui est en service.

   `World.can` et `World.capability` lui délèguent : toutes les gardes existantes suivent sans changer de signature.
2. **Statuts logiques** (`CapabilityStatus`, pur, `content/level-settings.ts`), dans cet ordre de priorité :
   - `off` : interdite par le niveau. Rien ne passe outre ;
   - `suspended` : coupée par une réaction ;
   - `locked` : module non installé ;
   - `faulty` : en panne ;
   - `ready`.

   Une capacité `faulty` ou `suspended` est refusée à son point d'autorité, comme `off`. Elle éteint la lampe et le projecteur, comme à la restauration (`enforceCapabilities`). Un objet tenu reste tenu : le poser ne demande jamais la pince.
3. **États du HUD** (`capabilityHudState`, pur), tirés du statut, de « connue » et de « en service » :
   - `hidden` : inconnue, ou `off` (révision du 2026-12-06) ;
   - `disabled` : `suspended` ;
   - `locked` ;
   - `faulty` ;
   - `active` : prête et en service ;
   - `available`.

   « En service » est de la **présentation seulement** : jamais sauvegardé, jamais lu par une garde. Côté World, ce sont la lampe allumée, le projecteur allumé et un objet dans la pince. Côté session, ce sont la vue robot (appareil photo), le zoom, la charge du saut, le carnet ouvert et la projection depuis la disquette photo. « Inconnue » ne bloque rien : seul le statut décide d'une action.
4. **États de départ par niveau (v40)** : `room.settings.capabilityStates.<id> = { hidden?: true, faulty?: true }`. Objet strict, une clé par capacité moteur. Absent : connue (si le niveau la propose, voir « Révision ») et en état. Un module déjà installé dans la visite est toujours connu.
5. **Changements en jeu : l'action de réaction `{ do: 'capability', capability, op }` (v40)**. Les opérations sont `reveal`, `hide`, `fault`, `repair`, `disable`, `enable` et `grant`. `grant` installe le module pour la visite, comme sa disquette, le fait connaître et le répare. Elle couvre :
   - les événements : début de niveau, message, minuterie ;
   - les terminaux : « est actionné » quand la réponse est acceptée ;
   - les mécanismes : capteurs, plaques, mémoires ;
   - les disquettes, par leur effet en console : la **disquette de capacité** installe, fait connaître et répare (la réinstaller répare un module en panne).

   L'action est rejouable : elle passe dans les réactions, dans le pas fixe de la simulation. Ce qui a changé depuis le départ est dans l'instantané (`capabilityStates`, facultatif ; absent : les états de départ). Le reste (modules installés) ne change pas.
6. **Événements** : `RobotCapabilities.events` est un `EventBus<CapabilityChange>` du cœur. Un changement n'est mis en file que si l'état **affiché** change. La file est vidée à la fin d'un pas de World, ou par la session juste après une entrée (touche, clic, molette, carnet). La session s'abonne et écrit seulement l'icône qui change. **Rien dans la boucle de rendu** n'écrit la barre : un test navigateur observe 0 mutation au repos.
7. **Présentation** :
   - `content/capability-catalog.ts` : glyphe, touches et ordre de chaque capacité. Données pures, typées par `Record<CapabilityId, …>` : ajouter une capacité au moteur oblige à la décrire ici ;
   - `apps/capability-sprite.ts` : **un seul sprite SVG** (11 symboles, `<symbol>` + `<use>`), écrit une fois dans la page, qui reprend les icônes existantes quand elles existent ;
   - `apps/capability-hud.ts` : la barre (`role="list"`, `aria-label` par icône, infobulle `role="tooltip"` au survol) ;
   - CSS : couleur par `data-state`, lueur phosphore, trames, cadenas superposé ; aucune animation continue.

   Les glyphes du laser et de la transformation sont dans le sprite mais **ne sont pas des capacités**. Ils le deviendront avec leurs gardes moteur (un id dans `capabilityIds`, une entrée au catalogue).
8. **Lab** :
   - « Réglages niveau » › Robot montre, pour chaque capacité, l'icône telle qu'elle apparaîtra au départ (même sprite, mêmes états), avec les cases « Inconnue » et « En panne » ;
   - l'atelier « Automatiser » propose « Capacité du robot » (sujet : la capacité ; verbe : les sept opérations), lue en phrase (« Réparer la capacité « Lampe » ») ;
   - la Vérification signale une panne que rien ne répare, une coupure que rien ne rétablit, et ne signale plus une capacité « par disquette » qu'une réaction installe.
9. **Scène** `?scene=capacites` (`content/capabilities-lab.ts`) : tous les états au départ et chacun des chemins de changement. Elle a des objectifs Lab.

## Conséquences

- Schéma v40 additif : `settings.capabilityStates` et l'action `capability`. L'étape v39 → v40 ne change que la version, avec la même empreinte. Les instantanés anciens se restaurent : sans `capabilityStates`, ce sont les états de départ.
- Player, Studio-test et Lab partagent le même runtime : la barre vit dans `startSession`, l'essai d'un niveau édité la montre telle quelle.
- Coût :
  - aucun objet par frame ;
  - par pas de simulation, trois comparaisons de booléens, seulement quand la révision du World a changé ;
  - par entrée, cinq comparaisons ;
  - DOM écrit uniquement sur changement.

  Pas de benchmark dédié : aucune boucle ne gagne de travail mesurable. À mesurer sur matériel avec les autres lots.
- Limites :
  - « connue », « en panne » et « coupée » sont propres à la salle (comme les mémoires des réactions) ; seule l'installation est partagée par la visite ;
  - pas de condition de réaction qui lise l'état d'une capacité ;
  - le motif pointillé d'une icône en panne dépend de l'héritage des styles dans `<use>` ; la couleur rouge et le cadre suffisent à la lecture ;
  - le laser et la transformation attendent leur moteur.

## Révision du 2026-12-06 : en haut à gauche, seulement ce que le niveau propose

Retour de jeu : la barre en bas à gauche montrait toutes les capacités du moteur, même celles dont le niveau ne parle pas. Huit icônes à 100 % dans chaque salle n'apprennent rien au joueur.

- **Position** : en haut à gauche de la vue (`left: 12px; top: 12px`), l'infobulle sous l'icône. La ligne d'état reste en bas à gauche, à sa place d'origine. Les métriques sont en haut à droite ; en mode édition la barre est masquée.
- **Capacité proposée par le niveau** (`capabilityOffered`, pur) : sa source est déclarée, « Dès le début » ou « Par disquette », dans la salle ou la campagne ; ou bien elle est réglée « En panne » au départ. Une capacité « Désactivée » (`off`) n'est jamais proposée : elle sort de la barre au lieu d'y rester en gris. Le gris (`disabled`) ne sert plus qu'à une capacité **coupée en jeu** par une réaction.
- **Connue au départ** (`capabilityKnownAtStart`) : proposée et non « Inconnue », ou module déjà installé dans la visite. « Inconnue » n'a donc de sens que pour une capacité proposée ; une réaction `reveal` ou une disquette (`grant`) fait toujours entrer une capacité dans la barre.
- **« Défaut » ne change pas le jeu** : la capacité reste utilisable, comme avant v40, mais n'est pas affichée. Aucune migration : seule la présentation change, les salles et instantanés existants se chargent tels quels. Une salle sans réglage n'a plus de barre.
- Lab : l'option s'appelle « Défaut (…, hors de la barre) », l'aide de l'onglet Robot le dit, et l'aperçu des icônes suit la même règle.
- Scène `capacites` : déclare pince, zoom (inconnu), lampe (en panne), appareil photo (disquette) et saut (interdit). Au départ : `gripper:available camera:locked lamp:faulty`.
