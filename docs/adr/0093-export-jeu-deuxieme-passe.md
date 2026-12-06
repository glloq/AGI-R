# ADR 0093 — Export pour le jeu, deuxième passe : noms jamais vus, plan réduit, logique qui ne tourne jamais

Date : 2026-12-06. Statut : accepté, implémenté et testé (unitaire, rejeu côte à côte, navigateur en rendu logiciel). Non qualifié sur matériel. Complète l'ADR 0092.

## Contexte

Audit, champ par champ, de ce que le fichier pour le jeu contenait encore après l'ADR 0092, en cherchant pour chacun qui le lit dans le jeu (runtime, rendu, interface du joueur) et qui ne le lit que dans le Lab. Mesure sur les 46 scènes du catalogue (après ADR 0092) : noms des objets 11,5 %, liaisons 5,3 %, plan d'étage 1,7 %, `structure` 1,0 %, le reste en dessous de 0,5 %.

## Constats

- **Noms des objets** : le joueur ne voit que ceux des commandes et mécanismes (« E · … », panneaux, annonces, carnet, état d'un terminal) et des objets à lire (`interactables`, `affordance.ts`, `notebook.ts`). Murs, sols, plafonds et décor ne sont nommés que dans le Lab (arborescence, placement, « Pourquoi ? »).
- **Noms des réactions, mémoires, mouvements, clips, caméras, pièces du plan** : jamais affichés en jeu (seulement dans les ateliers et des messages de validation).
- **Plan d'étage** : le jeu ne le reconstruit jamais ; il n'en lit que les rectangles des pièces (masque de lumière par pièce, `room-mask.ts`, `levelNeeds`). Portes, piliers, lampes, cloisons, ambiance, thèmes et lumières générées sont déjà des objets et l'éclairage du niveau.
- **Logique qui ne tourne jamais** : une réaction désactivée (`enabled: false`, aucune étape ne la réactive) ; une piste muette ou à côté de pistes solo (`compile.ts` ne les joue pas).
- **Champs d'édition** : groupes des réactions, des dialogues et des pistes, verrou et nom des pistes, verrou de LOD d'un maillage.
- **Gardés car lus par le jeu** : `structure` (prise par la pince, physique, priorité des lumières), collisions précalculées (`colliders` : les recalculer au chargement coûterait sur les anciens PC), noms des objets nommés ailleurs (un terminal peut les imprimer), dialogues (nom lu par un diagnostic).
- **Une piste de signal est lue par son nom de canal** (`channel`), pas par son identifiant : trouvé par le test, la règle « nommé ailleurs » couvre aussi ce nom.

## Décision

`gameLevel` (`src/content/game-export.ts`) ajoute : retrait des champs d'édition ci-dessus ; retrait des réactions désactivées et des pistes jamais jouées que rien ne nomme (identifiant ou canal) ; noms jamais vus remplacés par « - » (le schéma en exige un) ; plan réduit aux pièces. Les passes vérifiées de l'ADR 0092 (défauts, bruit) suivent.

**Vérification par le jeu lui-même** : `tests/game-export.test.ts` joue chaque scène et chaque station du catalogue côte à côte avec son fichier pour le jeu — même parcours, mêmes appuis sur E — et compare l'état complet du monde (`snapshot`, à 1e-9 près) et le nom de ce qui est proposé au joueur à chaque tick. `tests/e2e/game-export.spec.ts` rouvre le fichier de la démo Réveil et le joue.

## Options écartées

- **Raccourcir les identifiants** : sauvegardes, points de reprise, liens et campagne s'y réfèrent.
- **Format binaire, clés abrégées** : le fichier reste un JSON de salle validé par le même schéma ; gzip au transport réduit déjà la répétition des clés.
- **Recompresser ou réduire les textures importées** : avec perte, un indice peut devenir illisible (interdit par AGENTS.md) ; sans perte, il faudrait un encodeur (dépendance lourde) pour un gain incertain sur des PNG/JPEG/WebP déjà compressés.
- **Élaguer les GLB importés** (nœuds, animations non utilisés) : demande un réécrivain de GLB ; gain à mesurer sur de vrais modèles d'auteur. Reste un point ouvert.
- **Stocker les images autrement qu'en base64** (+33 %) : changerait le format du fichier unique (ADR 0091). Point ouvert.

## Conséquences

- Catalogue (46 scènes) : 549 223 → 475 933 caractères (−13 %, contre −10 % après l'ADR 0092) ; Réveil −13 %, Bureaux −13 %, Hangar −15 %, Portes et commandes −18 %, Terminaux −25 %. Compressé (gzip) : Réveil 3 308 → 2 809 octets, Bureaux 4 748 → 3 987, Terminaux 4 226 → 3 577. Calcul : 9 à 21 ms (médiane) sur les plus grandes salles, au clic.
- Ce qui reste est le niveau lui-même : mécanismes 13,5 %, positions 11,5 %, identifiants 9,4 %, tailles 9,4 %, surfaces 9,2 %, noms vus par le joueur 8,8 %, couleurs 7,6 %, solidité 5,7 %, liaisons 5,5 %.
- Un fichier pour le jeu rouvert dans le Lab montre « - » pour les murs, sols, réactions et mémoires : il n'est pas fait pour être réédité (le fichier du niveau, lui, garde tout).
- Prochain ADR libre : 0094.
