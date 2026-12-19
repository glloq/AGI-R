# L'onglet « Actionneurs » et les portes (lots AC)

Date : 2026-12-13. Statut : AC-1 à AC-4, AC-3b, AC-5 et AC-8 livrés (docs/status/2026-12-13-ac-1.md, docs/status/2026-12-13-ac-3-ac-4.md,
docs/status/2026-12-14-ac-3b.md, docs/status/2026-12-19-ac-5-ac-8.md). Reste : AC-6, AC-7, AC-9 à AC-12 (§ 5 : où reprendre).

Demande de greg (2026-12-13, 19 h 13) : la famille « Énigmes » des Outils ne lui plaît pas. Ce
sont surtout des **actionneurs** spécifiques déjà câblés (code, boutons dans l'ordre, caisse à
pousser, engrenages…) dont la combinaison doit se faire dans **Animer** et la **Logique**. Il veut
un seul onglet **« Actionneurs »** : tout ce que R-01 peut utiliser pour actionner quelque chose, et
tout ce qui peut servir de **variable de la pièce ou du niveau**. Les **portes** passent en
priorité : création intuitive dans Construire en 3D, aperçu direct du design et de l'ouverture,
catégories cohérentes avec les visuels, mécanique séparée pour la taille robot et la taille humaine.

## 1. Inventaire de l'existant face à la liste de greg

| Demande de greg | Ce qui existe (moteur, Lab) | Manque |
|---|---|---|
| **Collectables** : disquette, carte, clé, fusible | `item` (porté, `carry` entre salles), `disk` (7 sortes de disquettes), `socket` (socle qui attend un objet) ; modèles `floppy`, `access-card`, `key`, `fuse` ; famille Outils « Objets et socles » | Un seul outil « Collectables » avec les 4 objets en icônes ; clé et fusible marqués « mode humanoïde » (plus tard) |
| **Portes humaines** | Plan 2D : `doors[]` `kind` door (**monte toujours**), sliding (coulisse), 16 aspects `DOOR_LOOK_SPECS`, `auto` (zone d'approche) ; moteur : `door` en translation ou `swing` (charnière ±x/±y/±z, v27-v28) ; 20 prefabs de porte au Catalogue | Le mouvement suit le **type**, pas l'aspect : une porte de grange, une porte en bois ou une porte coupe-feu **montent** (le défaut). Pas de battant, pas de double vantail, pas de « vers le bas » depuis le plan. Les portes du plan sont **bloquées** dans la vue 3D |
| Coulissante simple / double | Simple (`sliding`) | Double vantail |
| Trappe / rotation depuis le haut (à forcer) ou le bas (à débloquer) | `swing` hinge ±y (trappe basculante, pont-levis, barrière) dans les prefabs | Rien dans le plan ; « forcer » (pousser) n'existe pas |
| Battante simple / double, **à ressort** (R-01 pousse, elle revient) | `swing` ouvre sur signal seulement | Mécanique de poussée + retour (moteur) |
| Ouverture verticale vers le haut / le bas | Vers le haut seulement | Vers le bas (dans le sol) |
| Pont-levis, coffre de banque | Prefabs « Pont-levis abaissé au levier », « Porte de coffre ronde battante » | Les ranger comme catégories de porte |
| Porte stylisée spécifique | — | Plus tard (aspects importés de Meshs) |
| **Accès robot aux conduits** : ouvert, grille, trappe coulissante 4 sens + couleurs, trappe à rotation dans les 2 sens à pousser | Conduits CD : `hatch` aux bouts (auto ou à clé) ; passage bas `crawl` + aspects chatière, grille d'aération, trappe basculante (**fermés seulement**, sans pièce derrière) | Les sortes d'ouverture et la couleur ; la trappe à pousser |
| **Ouvertures à gonds** : boîte, coffre, caisse, socle, grille | Modèles `office-safe`, `safe-door`, `key-cabinet`, `junction-box`, `fuse-box` ; `swing` possible sur tout objet `door` | Un outil « Ouvrant » : un corps + un couvercle/porte à gonds réglé en 2 clics |
| **Digicode, interphone** | `keypad` (chiffres), `terminal` (réponses), modèle `intercom` (haut-parleur), prefab « interphone-code » | Les deux comme actionneurs simples, sans porte attachée |
| **Boutons** carré / triangle / rond, **interrupteurs** à bascule, plat… | `switch`, `timed-button`, `step-button`, `lever`, `crank`, `selector` ; modèles `push-button`, `wall-button`, `wall-switch`, `lever`, `disconnect-switch` | Les 3 formes de bouton (aujourd'hui une seule) ; choix de forme en icônes |
| **Zone d'interaction / détection** (cube invisible) | `zone` (+ `fold`, `duct`, `pit`), `plate`, `weight-plate`, `facing-sensor`, `light-sensor`, caméra | Rangée dans l'onglet, avec ce qu'elle détecte |
| **Objets à pousser** cube, cylindre, boule, préréglés | `push-block` (poids, pas ; pivot Lynch, ADR 0151) ; caisse au Catalogue | Cylindre et boule (collision ronde : le moteur pousse des boîtes) ; préréglage « à pousser » distinct du décor |
| **Objets portés dans les mains** | — | Grosse partie à prévoir : le message de greg s'arrête là (question 749) |
| **Variables de la pièce / du niveau** | `counter`, `count`, `sum`, `compare`, `game-state`, `signal`, onglet Logique (PM-1), liens d'état (PM-2) | Les montrer à côté des actionneurs, avec un lien vers Logique |

Ce que la famille « Énigmes » pose aujourd'hui : 6 prefabs **déjà reliés à une porte**
(`door-vault` code, `door-pattern` boutons dans l'ordre, `door-crate` caisse + plaque,
`transmission` engrenages, `door-photocell` cellule, `door-barn` logique ET/OU). Ils restent au
Catalogue (réponse 303 : tout garder au catalogue), mais sortent des Outils.

## 2. Le principe retenu

- **Outils → « Actionneurs »** remplace « Énigmes » et « Objets et socles » : des **pièces seules**
  (un bouton, un digicode, une zone, une caisse à pousser, une disquette…), choisies par
  **icônes** avec le nom au survol (principe de greg pour les sélections). Ce qui les relie se fait
  dans Automatiser/Logique et, pour le mouvement, dans Animer. La fiche de chaque pièce garde son
  bouton « Que fait-il ? » vers Automatiser.
- **Portes** : un outil à part dans Outils (groupe « Parcours »), parce qu'elles vivent dans le
  plan (murs) et que greg veut les poser **en 3D** dans Construire.
- Deux tailles, deux mécaniques :
  - **Humaine** (porte, porte coulissante) : **automatique par défaut** (zone d'approche), ou sur
    signal ;
  - **Robot** (passage bas, accès aux conduits) : ouvertures propres au robot (ouvert, grille,
    trappe coulissante 4 sens, trappe à pousser).
- **Le mouvement est une catégorie liée au visuel** : chaque aspect dit quels mouvements il permet
  et lequel il prend par défaut. Une porte de grange coulisse, un rideau métallique monte, une
  porte en bois bat ; plus de porte de grange qui monte.

### Catégories de mouvement (portes humaines)

| Mouvement | Icône | Aspects qui le permettent (défaut en gras) |
|---|---|---|
| Monte | flèche haut | **Rideau métallique**, **Industrielle**, Grille, Sas, panneau lisse |
| Descend dans le sol | flèche bas | Grille, Industrielle, panneau lisse |
| Coulisse (1 vantail) | flèche côté | **Grange**, **Grille**, Vitrée, Sas, Chambre froide, panneau lisse |
| Coulisse (2 vantaux) | 2 flèches | **Vitrée**, **Ascenseur**, **Sas**, Industrielle, panneau lisse |
| Bat (1 battant) | quart de cercle | **Bois**, **Bureau**, **Coupe-feu**, **Étanche à volant**, Chambre froide, Vitrée, panneau lisse |
| Bat (2 battants) | 2 quarts | Bureau, Vitrée, Bois, Coupe-feu, panneau lisse |
| Battante à ressort (R-01 pousse) | quart + ressort | Bureau, Vitrée, Bois, panneau lisse — **AC-6** |
| Pont-levis, trappe haute/basse, coffre | — | **AC-7** |

Une porte sans mouvement écrit garde son comportement d'avant : une porte (`door`) monte et une
coulissante (`sliding`) coulisse, **sauf** si son aspect ne le permet pas : elle prend alors le
mouvement par défaut de l'aspect (la grange coulisse). Le champ `motion` est **optionnel** : aucune
montée de schéma (règle MD-4).

## 3. Lots priorisés (0 à 10)

| Lot | Priorité | Contenu | Dépend de |
|---|---|---|---|
| **AC-1** Mouvement par aspect | **10** | Champ optionnel `motion` des portes du plan ; table aspect → mouvements permis + défaut ; monte, descend, coulisse 1 et 2 vantaux, bat 1 et 2 battants (côté d'ouverture réglable) ; rangée d'icônes « Ouverture » dans le sélecteur de porte (plan et inspecteur) ; aperçu d'ouverture (bouton « Essayer » qui ouvre/ferme la porte dans la vue) | — |
| **AC-2** Portes libres dans la 3D | **10** | Retirer le blocage « appartient au plan d'étage » des portes : glisser une porte dans la vue la fait courir le long de son mur (même règle que le plan, `slideOpening`) ; le plan garde tous ses réglages | AC-1 (même fichier) |
| **AC-3** Outil « Portes » en 3D | **9** | Outils → Parcours → « Portes » : taille (humaine/robot), mouvement, aspect en icônes, puis clic sur un mur dans la vue : la porte est créée dans le plan, ouverte une fois pour montrer le mouvement ; porte fermée (sans pièce derrière) incluse | AC-1, AC-2 |
| **AC-4** Onglet « Actionneurs » | **9** | Remplace « Énigmes » et « Objets et socles » : collectables (disquette, carte ; clé, fusible marqués humanoïde), socle, boutons, interrupteurs, levier, digicode, interphone, zone, plaque, objets à pousser ; icônes + nom au survol ; prefabs d'énigme laissés au Catalogue | — |
| **AC-5** Accès robot | **8** | Passages bas et bouts de conduit : ouvert, grille, trappe coulissante (haut/bas/gauche/droite) avec couleur, même dessin de robot ; ouverture automatique ou sur signal | AC-1 |
| **AC-6** Battante à ressort | **7** | Moteur : porte battante que R-01 pousse en avançant, qui revient fermée (ressort) ; trappe « à forcer » (même règle sur charnière haute) ; option « verrouillée » sur signal | AC-1, moteur |
| **AC-7** Portes spéciales | **5** | Pont-levis, porte de coffre de banque, trappe depuis le haut/bas, porte stylisée importée de Meshs | AC-1 |
| **AC-8** Boutons et interrupteurs en formes | **7** | Bouton carré, triangle, rond (même mécanisme, 3 modèles légers) ; interrupteur à bascule, plat ; choix en icônes | AC-4 |
| **AC-9** Objets à pousser ronds | **6** | Cylindre et boule poussés (collision disque dans `boxes2d`), préréglés « à pousser » ; masse et frottement en curseurs | AC-4, moteur |
| **AC-10** Ouvrants à gonds | **6** | Boîte, coffre, caisse, socle, grille : un corps et un couvercle/porte à gonds (le `swing` existant), ouverture sur signal ou par E | AC-4 |
| **AC-11** Variables de la pièce | **5** | Dans Actionneurs, les compteurs, états et valeurs de la pièce et du niveau, avec un lien direct vers Logique | AC-4, fil Logique |
| **AC-12** Objets portés dans les mains | **4** (étude) | Deux bras (épaule 2 axes, coude, poignet, vérin), main à 2 doigts ; petits objets dédiés ; prendre, poser, empiler, lancer (réponse 749) | après les portes |

## 4. Questions à greg (740 à 759)

- **740** Mouvement d'une porte sans réglage : je garde l'ancien comportement (monte / coulisse)
  sauf quand l'aspect l'interdit (la grange coulisse). Recommandé : oui.
- **741** Une porte battante s'ouvre vers quelle pièce par défaut ? Recommandé : vers la pièce
  la plus grande (plus de place pour le battant), réglable par une icône « côté ».
- **742** Les prefabs « Énigmes » (code + porte, boutons dans l'ordre + porte…) : je les laisse au
  Catalogue (rubrique « Énigmes de porte ») comme exemples tout faits. Recommandé : oui.
- **743** « Objets et socles » fusionne dans « Actionneurs ». Recommandé : oui.
- **744** Battante à ressort : R-01 la pousse en avançant (sans touche) et elle se referme derrière
  lui au bout de 1 s. Recommandé : oui.
- **745** Clé et fusible : visibles dans Actionneurs mais grisés « humanoïde » tant que le mode
  humanoïde n'existe pas, ou utilisables par R-01 en attendant ? Recommandé : utilisables, avec une
  note.
- **746** Boule et cylindre poussés : ils roulent (continuent un peu après la poussée) ou glissent
  comme les caisses ? Recommandé : glissent d'abord (AC-9), roulement plus tard.
- **747** Accès conduits : la trappe coulissante garde le même robot dessiné sur toutes les
  couleurs (oui d'après ton message) ; combien de couleurs ? Recommandé : 5 (jaune, rouge, bleu,
  vert, gris).
- **748** Où mettre l'outil « Portes » ? **Réglé par greg (2026-12-13 19 h 47)** : en tête des
  Outils, dans cet ordre : portes et trappes, conduits, affiches/plaques/documents (en images,
  texte simple sans fond mis en avant), écrans/sons/vidéos, actionneurs, plateformes, industrie,
  mini-jeux, tuyaux et câbles, marquage sol et mur (avec le balisage lumineux), rambardes.
- **749** Objets portés dans les mains. **Réponse de greg (2026-12-13 19 h 26)** : pas bloquant
  pour les portes. Cible : deux bras (réductibles à un si besoin), épaule à deux axes de rotation,
  coude à un axe, poignet tournant dans l'axe du bras, un vérin (translation seule) avant et
  arrière sur chaque bras pour allonger certains segments, une main de deux doigts à deux phalanges
  (un axe chacune). On commence par de **petits objets spécifiques**, une habileté correcte et un
  jeu **simple** : prendre, poser, empiler, lancer au maximum. → AC-12 en lots courts, après les portes.

## 5. Hors de ce fil

- `src/audio` (fil audio v2).
- Le glisser-déposer des Outils et les vignettes (fil plateformes).
- Le plan 2D de Construire (PV-3, fil plan 2D central) : il applique la même règle que la vue
  3D (`slideSelection`) ; AC-2 libère donc aussi les portes dans le plan de Construire.

## 5. Où reprendre (pour la suite, 2026-12-14)

Fait et sur main :
- **AC-1/AC-2** (PR 203) : `motion`/`flip` des portes du plan (`src/content/room.ts`, table aspect → mouvements
  dans `src/content/floor-plan-data.ts`, vantaux dans `doorLeaves` de `src/content/floor-plan.ts`, 2e vantail
  `plan-leaf-<id>`) ; glisser une porte dans la 3D = `planWithMovedDoors` (appelé dans `commit()` de
  `src/apps/sandbox-editor.ts`) ; sélecteur `src/apps/plan/door-picker.ts`.
- **AC-3/AC-4** (PR 208) : outil `src/apps/door-tool.ts` (branché dans `src/apps/route-tool.ts`, `TOOL_GROUPS` dans
  l'ordre de greg) ; famille `actuator` dans `src/content/equipment.ts`.
- **AC-3b** : curseur « Essayer l'ouverture » dans la section « Portes et ouvertures » de l'inspecteur
  (`planDoorSection`, `src/apps/object-panel.ts`) → `editor.trial(ids, part)` (`src/apps/sandbox-editor.ts`) →
  `View.setTrial` (déjà utilisé par les assemblages, OU-3b). Les deux vantaux bougent ensemble.

À faire, dans l'ordre conseillé :
- **AC-6 battante à ressort** (moteur) : ajouter un mouvement `push` (optionnel, aspects bois/bureau/vitrée/
  panneau) ; dans `src/runtime/world.ts`, quand R-01 avance contre un vantail battant fermé, l'ouvrir du côté
  opposé au robot (inverser `swing.toward` selon le côté), le garder ouvert tant que le robot est dans la zone
  du battant, puis le refermer (même durée que `seconds`). S'inspirer de `pushPivot` (caisses) pour le contact.
  Option « verrouillée » = entrée booléenne déjà présente sur les portes.
- ~~AC-5~~ et ~~AC-8~~ : faits le 2026-12-19 (docs/status/2026-12-19-ac-5-ac-8.md). Passage bas : `look` flap/vent
  avec une pièce derrière = vantail (`robotLeaf`, `src/content/floor-plan.ts`), `motion` up/down/slide + `flip`, `tint`.
  Bout de conduit : `hatchStyle` (`look`, `slide`, `tint`) dans `src/content/floor-plan-ducts.ts`. Boutons : lot 30 du kit
  (`src/rendering/kit/assets-decor-30.ts`).
- **AC-10** ouvrants à gonds (réutiliser `swing`), **AC-9** objets ronds,
  **AC-7** portes spéciales, **AC-11** variables, **AC-12** mains (spec de greg, réponse 749).
- Poids du jeu : ~459 ko pour une cible de 450 (greg) : réutiliser le code des portes (`swing`, `doorLeaves`)
  plutôt que d'en ajouter ; le code du Lab reste dans `src/apps`.
- Vignettes des Affiches : mises de côté (greg, 2026-12-14).
