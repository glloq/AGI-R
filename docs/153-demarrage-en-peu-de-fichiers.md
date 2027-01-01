# 153 — Le démarrage du jeu en peu de fichiers (OPTIM-3)

Étude et lot du 22 décembre 2026. Rien ne change à l'écran ni en jeu. ADR 0225, code dans `tools/game-chunks.ts`.

## Mesure de départ

Main e8cf50e : **449,6 ko** gzip hors Neural Boot, en 34 fichiers. Les neuf PR ouvertes ce jour-là (430, 432, 436, 438, 440 à 444) ajoutent ensemble 4,6 ko. Gains mesurés en remplaçant des modules par un bouchon dans un vrai build (un vrai lot gagne un peu moins) :

| Piste | Gain | Suite |
|---|---|---|
| Regrouper les fichiers du démarrage | 10,6 ko en deux blocs | fait, en quatre blocs |
| Three.js sans la gestion des casques | 3,4 ko | fait |
| Affiches et marquages à la demande | jusqu'à 7,5 ko | en réserve |
| Répliques toutes faites des IA à la demande | jusqu'à 4,4 ko | en réserve |
| Contrôles croisés de `room.ts` hors du jeu | jusqu'à 14,9 ko | non : un niveau abîmé ne serait plus détecté |

Écarté : vider les shaders de Three.js qui semblent inutilisés (1,6 ko, casse les reflets, qui s'en servent) ; raccourcir les noms privés (1,4 ko) ; compacter le GLSL (0,7 ko).

## Fait

1. **Quatre fichiers** au lieu d'une trentaine : `boot` (Neural Boot), `three`, `content` (schémas, catalogues, zod), `engine` (le reste). La liste des modules se déduit des imports statiques de `src/game.ts` et `src/game-runtime.ts` : rien à tenir à jour. Ce qui est chargé à la demande n'y entre pas.
2. **Three.js sans casque** : la classe `WebXRManager` est remplacée au build par une version qui répond « pas de casque ». Une mise à jour de Three.js qui la change fait échouer le build.

Résultat : **449,6 → 438,1 ko**, Neural Boot 25,6 → 25,2 ko.

## Premier affichage et cache

- Neural Boot : son fichier n’importe pas le moteur ; il se met en place 0,35 s après l’ouverture, comme avant (même réseau bridé que ci-dessous).
- Menu du jeu, réseau bridé à 4 Mbit/s et 80 ms, trois visites sans cache : 1,56 → 1,48 s.
- Entre deux publications (les six dernières de main), un joueur qui revient retélécharge 230 ko si le contenu n'a pas changé (228 à 229 avant), 322 à 324 sinon (252 à 306 avant). Trois blocs, sans `content` à part, gagneraient 1,5 ko de plus mais feraient retélécharger 320 ko à chaque fois. Three.js reste en cache dans tous les cas.

## OPTIM-4 : ce que le niveau n'utilise pas n'est pas chargé

Règle de greg (2026-12-22) : une fonction dont le niveau ne se sert pas ne se charge pas dans le jeu du joueur. Même principe que l'ADR 0191 : le besoin se lit dans le niveau avant sa validation, et le module arrive avant la première salle, jamais après elle.

- **Affiches, textes, marquages et images d'écran** (rangée `decals` de `rendering/visuals.ts`) : chargés si une salle de la visite a un marquage ou une image. Un marquage peut porter un indice : si le module manque, le jeu affiche l'erreur et « Réessayer » au lieu d'ouvrir la salle sans lui.
- **Répliques toutes faites des IA** (depuis OPTIM-5, dans la famille `ai`) : chargées si une IA écrit ou répond dans une réaction, un dialogue ou un terminal, ou si ses réglages sont dans le niveau.

Résultat : **438,1 → 426,5 ko**. Le Lab charge tout à son ouverture, comme avant.

### Liste mesurée avant OPTIM-5

Gains mesurés un par un, en remplaçant les modules par un bouchon (maximum ; ils ne s'additionnent pas exactement) :

| Partie | Gain | Utile aux niveaux qui ont |
|---|---|---|
| Réactions et animations | 10,1 ko | une logique dans Orchestrer, un mouvement |
| Fiches des objets du kit (`asset-kit.ts`) | 7,7 ko au plus | seulement les objets posés |
| IA (messages, dialogues, mots-clés) | 5,6 ko | une IA |
| Appareil photo et projecteur de R-01 | 5,4 ko | la capacité photo ou projecteur |
| Modèles importés | 5,1 ko | un modèle importé |
| Écrans de terminal | 4,0 ko | un écran |
| Scores, statistiques et carnet | 3,0 ko | un tableau de fin |
| Robot simplifié | 2,9 ko | (secours si le modèle de R-01 ne charge pas) |
| Tapis, mini-jeux, surveillance, aides d'édition, ascenseurs | 2,2 ; 1,9 ; 1,7 ; 1,6 ; 1,3 ko | l'élément en question |

Déjà à la demande dans les PR ouvertes : commandes tactiles (432) et traces d'usure (442).

## OPTIM-5 : un seul mécanisme pour tous les systèmes

Demande de greg (2026-12-22) : retirer du jeu du joueur tout ce que le niveau n'utilise pas, en gardant des systèmes faciles à combiner et légers.

### La règle

1. **Un système = une rangée** : `runtime/families.ts` pour la logique, `rendering/visuals.ts` pour le dessin. La rangée dit son nom, où est son code (`load`) et quels niveaux s'en servent (`needs`). Rien d'autre à brancher : ni dans le démarrage du jeu, ni dans le Lab (pour une famille, l'ajouter aussi à `families-all.ts`, pour les tests).
2. **Le besoin se lit dans le niveau exporté**, son document entier : un système appelé par un autre (un terminal qui fait parler une IA, une réaction qui commande un ascenseur) y est nommé, donc trouvé. Dans le doute, `needs` répond oui. Aucun système n'en déclare un autre.
3. **Tout arrive avant la première salle**, d'un seul coup (`apps/system-loading.ts`). Un échec affiche « Réessayer », sauf pour un simple décor (`optional` : lignes au sol, capsule, slimes), sans lequel la salle s'ouvre quand même. Aucun `import()` ajouté ailleurs pour un système du niveau.
4. **Le code qui s'en sert** appelle `of(système, salle)` : le code s'il est là, une erreur qui le nomme si la salle en a besoin, rien sinon. Sans lui, un remplaçant vide répond (`NO_MACHINES`, `NO_PHOTO`…) et la sauvegarde garde la même forme.
5. **Pas de miettes** : sous 3 ko environ, un système rejoint une rangée voisine (ascenseurs, tapis, caméras et imprimantes vont ensemble). Chaque fichier coûte une requête et se compresse seul. Exception : les objets du kit, un fichier chacun (OPTIM-7), car un niveau n’en montre que quelques-uns par lot.
6. **Un schéma n'est pas un moteur** : ce que toutes les salles lisent (schéma, constantes) reste dans un fichier à part du code à la demande, sinon tout reste au démarrage.
7. Le système ajouté entre dans `tests/level-systems.test.ts` (une entrée dans `PARTS`) : seul, avec chacun des autres et tous ensemble, le niveau doit se jouer, se sauver et se reprendre comme avec tout chargé.

### Ce qui a bougé

| Système | Chargé si le niveau a |
|---|---|
| Ascenseurs, tapis, caméras, imprimantes (`machines`) | l'un d'eux |
| Messages, dialogues, mots-clés et répliques des IA (`ai`) | une IA qui écrit ou répond, un réglage d'IA |
| Appareil photo et projecteur de R-01 (`photo`) | l'une des deux capacités, une photo sur disquette ou un mécanisme optique |
| Écrans de terminal, écrans plats, projecteurs (`screens`) | une console, un écran |
| Affiches, lignes au sol, capsule, slimes | comme avant, par le même registre |

L'appareil photo et le projecteur sont présents quand le niveau n'en dit rien : il faut les régler sur « Désactivée » pour que le jeu ne les charge pas (N1 le fait).

Restent au démarrage : les humeurs et l'affection des IA (lues par les conditions, 1 ko), le panneau d'étages (0,4 ko), les fiches des mini-jeux (1,8 ko au plus, liées au schéma de la salle). Les modèles importés étaient déjà à la demande : le gain annoncé venait surtout de parties de Three.js dont R-01 a besoin.

### Mesure (ko gzip, hors Neural Boot, sur main dbaee0cd)

OPTIM-4 et OPTIM-5 ensemble :

| | Avant | Après |
|---|---|---|
| Démarrage | 443,0 | 413,4 |
| N1, démarrage et systèmes | 454,0 | 415,8 |
| Complexe, démarrage et systèmes | environ 493 | 484,4 |

## Les affiches (lot OPTIM-6, 2026-12-23)

L'export de la carte Usine pesait 1183 ko à la première visite, dont 413 ko pour 14 images d'affiches. Deux changements, sans réglage :

- **Une petite copie pour les murs.** Une affiche de mur est dessinée dans une case de 244 px de l'atlas commun, mais son fichier en faisait 512. Le jeu demande maintenant la copie de 244 px (`src/content/images/small/`, écrite par `tools/optimize-posters.py`). Le grand fichier reste pour ce qui le montre en grand : affiche lue de près, image recadrée, surface d'objet, export GLB.
- **Rien pour les pièces jamais vues.** Dans un niveau où seules les pièces en vue sont dessinées (docs/162), l'image d'une affiche se télécharge quand sa pièce est vue la première fois. Les autres niveaux chargent toutes leurs affiches au départ, comme avant.

| Première visite (ko sur le réseau, Neural Boot compris) | Avant | Après |
|---|---|---|
| Usine | 1183 | 849 (environ 956 toutes pièces vues) |
| Complexe | 930 | 895 |

Mesure : jeu construit, niveau exporté comme par « Exporter pour le jeu », servi en gzip à un vrai navigateur, 30 s après l'entrée dans la salle.

## Les mains de R-01 (lot MAINS-1, 2026-12-24)

Rangée `hands` de `runtime/families.ts` : ce que R-01 tient, avec quelle main, et où sont les objets qu'il a posés (`runtime/gripper.ts`). Chargée si le document du niveau contient un objet à prendre (`"grippable":true`) ; sans objet, le monde répond avec `NO_HANDS` et la sauvegarde garde sa forme. Ce que le monde et le robot dessiné lisent sans ce code (portée et hauteur de la prise, largeur des deux mains) est dans `runtime/robot.ts`.

Mesuré sur main 2ecb769 : démarrage 428,3 → 428,1 ko gz hors Neural Boot ; la famille pèse 0,84 ko gz. C'est sous les 3 ko de la règle 5 : la rangée existe dès ce lot parce que les lots MAINS suivants (deux mains, objets lourds, traînage, lancer, commandes tenues) y mettent leurs règles.

MAINS-2 (même jour) : un objet par main, famille à 1,2 ko gz ([ADR 0251](adr/0251-mains-famille-et-etat-du-jeu.md)).

## OPTIM-7 : l'inventaire de ce qui se charge sans servir (2026-12-24)

Demande de greg : vérifier sur de vrais niveaux exportés du Lab que le joueur ne télécharge que ce que le niveau utilise, et essayer l'AVIF. Méthode : niveau exporté comme par « Exporter pour le jeu », jeu construit, servi en gzip à un vrai navigateur, liste des fichiers demandés et part du code jamais exécutée (couverture du navigateur, ramenée aux fichiers sources).

### Ce qui se chargeait sans servir

- **Les objets du kit, par lots de vingt.** Un bureau faisait venir tout son lot : 99 ko pour les 90 objets de décor de l'Usine, 50 ko pour les 35 de Complexe. Les objets de base (caisse, table, lampes…) étaient au démarrage de tous les niveaux. Maintenant **un fichier par objet**, demandé si le niveau le montre (`tools/kit-objects.ts`, `rendering/kit/kit-objects.ts`). Les sources ne changent pas : on écrit toujours dans les lots, le build du jeu les découpe, le Lab garde les lots. Rien à inscrire pour un nouvel objet. Un objet à mécanisme qui ne se télécharge pas arrête le départ avec « Réessayer » ; un simple décor reste une boîte à sa taille.
- **La moitié des styles.** `src/style.css` sert au jeu et au Lab. Le build du jeu retire les règles qui nomment une classe, un id ou un `data-` qu'aucun module du jeu n'écrit (`tools/game-css.ts`) : 22,7 → 12,8 ko. Dans le doute, une règle reste.
- **Le moteur des réactions** : famille `reactions`, si le niveau a une réaction ou une mémoire.
- **Les panneaux de réglage** (lecture, cadran, clavier, 15 ko avec leurs dessins) : préparés seulement si un objet du niveau en ouvre un.

### Affiches en AVIF

Les 60 copies de mur (244 px), réencodées depuis les grandes ; ressemblance = SSIM moyen avec l'image réduite sans perte :

| | Poids | Ressemblance |
|---|---|---|
| WebP 80 (avant) | 845 ko | 0,960 |
| AVIF 62 | 572 ko | 0,952 |
| **AVIF 55 (retenu)** | **458 ko** | 0,935 |
| AVIF 48 | 358 ko | 0,914 |

Comparées à l'œil sur quatre affiches, dont les trois qui perdent le plus : à 55, le dessin et les textes sont les mêmes, seul le grain du papier est un peu lissé. Un navigateur qui ne lit pas l'AVIF le découvre à la première affiche et prend le WebP (`content/poster-webp.ts`, chargé dans ce cas seulement). Les grandes affiches, lues de près, restent en WebP.

### Mesure

| Première visite (ko sur le réseau, Neural Boot compris) | Avant | Après |
|---|---|---|
| Pièce vide | 614 | 570 |
| N1 | 602 | 557 |
| Usine | 883 | 788 |
| Complexe | 914 | 848 |

Démarrage hors Neural Boot : 429,8 → 410,9 ko.

Le prix : plus de fichiers (Usine 79 → 165). Sur un réseau simulé à 4 Mbit/s et 80 ms, l'Usine et Complexe sont prêts dans le même temps qu'avant en HTTP/2 (ce que sert GitHub Pages) ; sur un serveur resté en HTTP/1.1, les objets de l'Usine arrivent environ 1 s plus tard.

### Ce qui reste

- **Appareil photo et projecteur de R-01 : 15 ko dans tout niveau qui n'en dit rien**, puisqu'il les a alors. Réglé pour les nouveaux niveaux par OPTIM-8, ci-dessous.
- `world.ts` et `view.ts` : le code propre à chaque mécanisme y est mêlé au reste (environ 40 ko non exécutés dans une pièce vide). Le séparer est un gros chantier.
- Three.js : environ 65 ko non exécutés, mais liés entre eux.

## OPTIM-8 : un nouveau niveau part sans capacité (2026-12-24)

greg (2026-12-24) : « désactiver tout ce qui n'est pas utilisé dans un niveau (mais rendre activation simple comme avant depuis inspecteur) ».

Un niveau créé dans le Lab (« Pièce vide », « Nouveau niveau », modèle de salle, plan d’étage) écrit toutes les capacités de R-01 sur « Désactivée » (`content/new-level.ts`) : il roule, et l’auteur lui donne le reste. Seuls l’appareil photo et le projecteur pèsent (15 ko à eux deux, plus chargés) ; le laser l’était déjà à la demande, les autres capacités ne coûtent rien. La valeur par défaut du moteur ne change pas : **un niveau déjà fait garde ce qu’il avait**, même s’il s’en sert sans le dire.

Pour activer :

- **Inspecteur de R-01, « Capacités »** : un clic sur l’icône active ou désactive ; la liste (« Par disquette »…) reste à côté. Le titre dit combien sont activées, et la section est ouverte quand il n’y en a aucune.
- **« À vérifier »** propose en un clic la capacité qu’un objet attend : pince (objet à saisir), lampe (salle sombre, capteur, indice à la lampe), appareil photo, projecteur, mémoire photo, comme le laser.

Une disquette ou une réaction qui donne une capacité désactivée ne fait rien : c’est maintenant signalé aussi. Dans une campagne, le niveau l’emporte : un nouveau niveau y remet « Défaut » pour suivre la campagne.

## OPTIM-10 : le code que seul le Lab appelle reste hors du jeu (2026-12-30)

Avec les lots de la semaine, le démarrage du jeu était remonté à 455,0 ko, au-dessus de la cible de 450. La vue (`view.ts`), la session et le monde servent au jeu et au Lab : le bundler retire une fonction que personne n'importe, jamais une méthode que personne n'appelle. Le jeu emportait donc les flèches de déplacement, la sélection, les guides de saut, l'édition des lampes sur place, etc.

`tools/lab-only.ts`, dans le build du jeu seulement :

1. lit les modules que le jeu peut charger, `import()` compris ;
2. retire les méthodes de nos classes, et les fonctions de l'objet rendu par une fonction exportée (comme `edit` de la session), dont **aucun module du jeu ne lit le nom** ; puis celles que seules les retirées lisaient ;
3. remplace `this.editable` (vue) et `options.editable` (session) par `false` : le jeu n'ouvre jamais une vue d'édition.

Dans le doute, un membre reste : nom lu sur n'importe quel objet, écrit dans une chaîne, ou lu par Three.js ; classe qui hérite d'une autre ; donnée. Rien à déclarer quand on ajoute une méthode : si le jeu l'appelle, elle y est. Seule écriture à éviter : fabriquer le nom d'une méthode par morceaux (`vue['set' + nom]()`), que l'outil ne peut pas voir ; aucun module du jeu ne le fait.

| Démarrage hors Neural Boot (gzip) | Avant | Après |
|---|---|---|
| Moteur | 203,6 ko | 196,5 ko |
| Total | 455,0 ko | **447,8 ko** |

Même nombre de fichiers au démarrage (7), mêmes systèmes à la demande. Le build du jeu dure environ 6 s de plus. Le Lab n'est pas touché. Test : `tests/lab-only.test.ts`.

## OPTIM-11 : l'animation des objets et les repères au sol à la demande (2026-12-31)

Le jeu était remonté à 451,7 ko (ombres des objets mobiles, pentes des petits robots). Deux rangées de plus dans `rendering/visuals.ts` :

- `animated` : ce qui écrit les valeurs des animations sur les objets (`rendering/animation/binder.ts`). Même condition que le moteur d'animation (`playsAnimations`, `runtime/families.ts`) : l'un ne vient jamais sans l'autre.
- `marks` : trous, points de reprise et fins de niveau dessinés au sol (`rendering/floor-markers.ts`).

Démarrage hors Neural Boot : 451,7 → **447,6 ko** gz. Un niveau qui s'en sert télécharge les deux petits fichiers avec ses autres systèmes, avant sa première salle : son poids total ne baisse pas. Test : `tests/level-systems.test.ts`.

## RESSOURCES-1 : ce qui ne sert qu'à une vue d'édition (2027-01-01)

Le jeu était remonté à 451,3 ko. Deux changements :

- `rendering/editor-aids.ts` réunit ce que seul le Lab dessine par-dessus la pièce (cadres, fils, guides, poignées, flèches de déplacement). Le jeu ne le crée plus et ne le télécharge plus.
- `tools/lab-only.ts` retire d'abord les branches que la vue d'édition seule emprunte (`if (this.editable) …`), puis cherche les noms que personne ne lit : ce que ces branches étaient seules à appeler part aussi. Écrire `this.editable` en toutes lettres dans `view.ts` et `options.editable` dans `session.ts` ; passé par une variable, le tri ne le voit pas.

Démarrage hors Neural Boot : 451,3 → **446 ko** gz. Test : `tests/lab-only.test.ts`.
