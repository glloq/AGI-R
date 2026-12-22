# Atelier Sons : chemin pour l'interface (lots SO-U)

Date : 2026-12-12. Demande de greg du même jour. Base : `claude/so-v5-moteur-son` (PR #155, lot SO-V5).
Numéro de doc 87 et préfixe de lot **SO-U** confirmés par le coordinateur le 2026-12-13 (docs/80 R8). Le guide de l'auteur reste `docs/75-atelier-sons.md`.

## 1. État de départ (mesuré sur Complexe, 1366 × 768)

- L'atelier est une page posée sur tout le corps du Lab, avec sa propre grille fixe (bibliothèque à
  gauche, plan au centre, sources et préécoute à droite). Les panneaux ne se règlent pas et ne se
  ferment pas, alors que le Lab a déjà ce code (`studio-shell.ts` : séparateurs, boutons de bord,
  largeurs gardées par le navigateur).
- Trois rangées prennent 160 px au-dessus du plan : les quatre familles (Objets, Interactions,
  Système, Ambiance), le titre « Plan sonore » avec l'étage et le zoom, puis les outils. Le plan
  garde 486 px de haut sur 768.
- L'étage est une liste déroulante au-dessus du plan : on ne voit pas d'un coup d'œil combien
  d'étages existent.
- Les sources sont une liste plate à droite, au-dessus de l'inspecteur : 25 sources sur Complexe,
  5 visibles, et l'inspecteur n'a que le tiers bas de la colonne.
- Le budget est une ligne de texte en bas de la bibliothèque (« 2/8 réglages · 0,71 Kio / 3 Kio »).
- Le fichier `sound-editor/index.ts` fait 1 149 lignes en une fonction (docs/76, point 6, lot SO-4
  jamais fait).
- Moteur : tout est synthétisé. Aucun fichier audio importé, aucune boucle continue, aucun texte
  affiché dans l'espace près d'un haut-parleur.

## 2. Cible

```
┌ en-tête du Lab : fichier · ateliers · ligne de budget « Sons » (survol détaillé) ──────────────┐
├───────────────┬──────────────────────────────────────────────────────┬─────────────────────────┤
│ GAUCHE        │ [♪ Interaction][∞ Continu][ZIA][♫ Ambiance]   outils │ DROITE : inspecteur     │
│ onglets :     ├──────────────────────────────────────────────────────┤ objet sélectionné       │
│ · Sources     │                                                      │ · écoute, volume        │
│   (étage →    │                     plan 2D                          │ · un bloc par usage :   │
│   pièce →     │                                                      │   son affecté, écouter, │
│   source)     │                                                      │   éditer (modale)       │
│ · Bibliothèque│                                                      │ · portée, transmission  │
│ · Ajouter     │                               ┌────────────────────┐ │ · haut-parleur : texte, │
│   (points)    │                               │RDC│+1│+2│ − + ⛶   │ │   mélodie, déclencheur  │
├───────────────┴───────────────────────────────┴────────────────────┴─┴─────────────────────────┤
```

- **Gauche et droite** : les deux panneaux du Lab eux-mêmes. Séparateur glissant, bouton de bord
  pour fermer ou ouvrir, largeur et état gardés. Aucun code de redimensionnement nouveau.
- **Centre** : une seule rangée au-dessus du plan (filtres d'affichage à gauche, outils à droite), puis
  le plan sur toute la hauteur. Étage et zoom en surimpression compacte en bas à droite du plan.
- **Haut** : la ligne de budget du niveau laisse sa place à une ligne « Sons » tant que l'atelier est
  ouvert, comme Meshs le fait pour le coût de l'asset.

## 3. Ce qui se réutilise

| Besoin | Code existant | Comment |
|---|---|---|
| Panneaux réglables et fermables | `studio-shell.ts` l. 187 à 221, `style.css` (`--left`, `--right`, `data-hide-left`, `data-hide-right`) | L'atelier pose son contenu dans `[data-panel="left"]` et `[data-panel="right"]`, comme Animer. Rien à écrire dans le shell. |
| Plan 2D | `plan/view.ts` (`fitView`, `zoomAt`, `panBy`), `plan/render.ts` (`drawPlan`) | Déjà utilisés. |
| Sources par pièce | `content/room-groups.ts` (`planRoomGroups`), `floor-plan.ts` (`roomAtPoint`) | Même regroupement que l'arborescence de Construire. |
| Onglets de gauche | classe `.studio-left-tabs` | Même apparence, onglets propres à l'atelier. |
| Ligne de budget | `mesh-editor` (`.mesh-cost-line`), `resource-monitor/bar.ts` (survol), `ui.ts` (`gauge`) | Même place et mêmes couleurs d'état. |
| Texte près d'un haut-parleur | `zia-box.ts` (trait vers le haut-parleur projeté, `view.projectVisible`) | Un bloc DOM placé sur la projection, sans objet 3D ni texture. |
| Préférences | `kept-prefs.ts` (`KeptPrefs`) | Onglet de gauche choisi, filtre actif. |

À créer : la pastille d'étage (aucune vue du Lab n'en a), les libellés courts « RDC », « +1 », « +2 »
(fait par SO-U1 : `sound-editor/plan-corner.ts`). L'onglet Outils de Construire a déjà une tuile
« Haut-parleurs » et une tuile « Ambiances sonores · bientôt » : l'onglet « Ajouter » de U2 appelle le
même outil de pose (docs/76, SO-3, réponse 154) et U6 remplit la seconde tuile.

## 4. Lots

Chaque lot : une branche, une PR, typecheck, lint, tests unitaires en entier, tests navigateur ciblés.
Les lots U1 à U5 ne touchent que le Lab (module chargé à la demande) : poids du jeu inchangé.

| Lot | But | Contenu | Touche |
|---|---|---|---|
| **SO-U1** Fenêtre (fait, `docs/status/2026-12-12-so-u1.md`) | La même fenêtre que les autres ateliers | Panneaux du Lab réutilisés (gauche : Sources et Bibliothèque en onglets ; droite : inspecteur sur toute la hauteur). Titre « Plan sonore » retiré. Étage (RDC, +1, +2) et zoom en bas à droite du plan. Une seule rangée au-dessus du plan : familles en icônes, outils en icônes. Les quatre familles gardent leur sens pour ce lot. | Lab |
| **SO-U2** Gauche (fait, `docs/status/2026-12-12-so-u2.md`) | Trouver une source sans chercher | Sources en arbre : étage, pièce, source, avec le nombre de sources par pièce ; nœud « Robot » pour les sons d'action, qui quittent les familles ; recherche. Bibliothèque : tous les sons prêts (objets, robot, annonces, variantes ; puis catalogue SO-V2). Onglet « Ajouter » : haut-parleur d'annonce, haut-parleur d'ambiance, point d'écoute (point sonore avec U6). Sortie du fichier unique : `source-tree.ts`. | Lab |
| **SO-U3** Droite (fait pour l'inspecteur, `docs/status/2026-12-12-so-u3.md`) | Tout régler pour l'objet choisi | Le nom de la source en titre, puis un bloc par **usage** (« À l'ouverture », « À la fermeture », « À chaque manœuvre », « Avant l'annonce »…), bordé de la couleur du type : son affecté, écouter, éditer (modale). **Une portée par objet** (décision du 12), saisie ou tracée sur le plan depuis l'inspecteur. Sections « Volume et portée », « Haut-parleur », « Au point d'écoute » ; préécoute en pied de panneau ; le champ modifié garde le focus. **Reste** : « Affecter à la sélection » depuis la bibliothèque, modale d'édition à onglets, bloc « bruit continu » (avec U6). | Lab |
| **SO-U4** Filtres et couleurs du plan (fait, `docs/status/2026-12-12-so-u4.md`) | Choisir ce que le plan montre, et le lire d'un coup d'œil | Quatre boutons au-dessus du plan, cumulables, chacun avec sa couleur, son icône et son nombre de points : **Interaction** (bleu, tout objet qui sonne quand on agit dessus), **Continu** (orange, sons répétés sans action du joueur), **ZIA** (vert de ZIA, remplace « Système » : haut-parleurs où ZIA parle), **Ambiance** (violet, sons de décor joués une fois ; musiques de l'auteur avec U8). Même couleur sur les pastilles du plan, les cercles de portée et les lignes de l'arbre ; sélection en blanc. « Sources réglées seulement ». « Ajouter » gagne « Son continu (boucle) ». Sortie : `source-kind.ts`. | Lab |
| **SO-U5** Budget (fait, `docs/status/2026-12-12-so-u5.md`) | Voir ce que le son coûte | Ligne « Sons » à la place de la ligne du niveau tant que l'atelier est ouvert : sons continus, objets au son remplacé, sons personnalisés, taille des réglages, et la mesure la plus chargée en jauge. Survol, clic ou clavier : une jauge par mesure avec sa quantité (« 1 / 4 »), le pire cas de voix simultanées, un conseil nommé dès qu'une mesure dépasse 70 %. Les deux nouvelles limites (sons continus, voix au pire) restent propres à l'atelier (`sound-budget.ts`) tant qu'elles ne sont pas mesurées sur d'anciennes machines ; les sons importés entreront avec U8. | Lab |
| **SO-U9** Zones d'écoute (fait, `docs/status/2026-12-12-so-u9.md`) | Voir où le son s'entend vraiment | La portée dessinée sur le plan est la zone où le robot entend la source, calculée avec la règle du jeu : rond entier si les murs laissent tout passer, zone arrêtée aux murs s'ils arrêtent tout, et une zone plus petite en pointillés derrière les murs quand le son passe un peu. En jeu, ce son-là est **assourdi** (un passe-bas partagé). « Simuler les portes ouvertes » passe dans la rangée du plan. Les rambardes, garde-corps, plinthes et conduits bas ne comptent plus comme des murs. | Jeu + Lab |
| **SO-U10** Étages et objets (fait, `docs/status/2026-12-12-so-u10.md`) | Voir et régler ce qui passe d'un étage à l'autre | Un plancher retient le son comme un mur (20 % par défaut, assourdi), sauf par une trémie ; réglage par source, affiché seulement si le son atteint le plafond ou le plancher. La zone de la source apparaît sur l'étage voisin (tirets longs, étiquette à son aplomb), la pastille de cet étage est marquée, l'inspecteur le dit en une phrase et donne la portée au sol selon la hauteur. Les meubles et objets pleins sont dessinés en rectangles sur le plan, les hauts distingués des bas, sans manipulation. | Jeu + Lab |
| **SO-U11** Optimisation (fait, `docs/status/2026-12-12-so-u11.md`) | Le même atelier, moins de calculs | Chaque partie n'est refaite que si elle change : zones gardées par ce qui les forme, plan non repeint pour un son, arbre et pastilles gardés, un seul dessin par clic. Une zone coûte 3,6 fois moins. Le plan partagé garde ses murs construits pendant un glissement ; un changement de son ne reconstruit plus rien dans la vue 3D. Aucune fonction retirée. | Lab, règle d'écoute (sans changement de résultat) |
| **SO-U12** Export joueur (fait, `docs/status/2026-12-12-so-u12.md`) | Le joueur ne charge que ce qui s'entend | « Exporter pour le jeu » retire des sons ce que seul l'atelier lit (le type « ambiance » d'un point) et ce qui ne change rien en jeu : réglages d'un décor qui ne sonne pas, volume à 100 %, son affecté à lui-même, transmission habituelle, réglages d'une source muette, variantes affectées à rien d'audible, nom des variantes. Le compte rendu de l'export le dit ; le budget des sons affiche la taille que le jeu garde. Un test rejoue la règle d'écoute du jeu sur l'original et sur l'export : mêmes sons, mêmes volumes. | Lab (export) |
| **SO-U6** Point sonore | Un point qui fait du bruit | Nouvel objet sans mesh : son continu (boucle avec fondu) ou déclenché (entrée, zone). Lecteur : voix tenues bornées, arrêt hors de portée. Champs optionnels : pas de nouvelle version de schéma. Scène de test et point dans Complexe. | jeu, schéma |
| **SO-U7** Texte flottant | La voix de ZIA dans l'espace | **Mécanique centrale du jeu** (décision du 12) : un texte court flotte près d'un haut-parleur. Avec réseau, c'est le canal de conversation avec ZIA ; sans réseau pour le smartphone, un haut-parleur envoie un message court, sans interaction. Bloc DOM placé sur la projection du haut-parleur (pas d'objet 3D ni de texture), bips de ZIA joués depuis le haut-parleur, portée et murs pris en compte. Après la fusion de la PR #154 (ZIA dans le jeu : bulle, réseau, téléphone), pour ne pas faire deux bulles. | jeu, Lab |
| **SO-U8** Ambiance importée | Musique et sons de l'auteur | Trois marches, de la plus légère à la plus lourde (§ 7) : **a.** partition jouée par le synthé du jeu (import MIDI converti dans le Lab) ; **b.** fichier compressé mono (Opus, MP3) lu en continu, boucle et fondu, bus séparé ; **c.** module tracker `.mod`, si son caractère plaît. ADR, banc mémoire et chargement sur vieux PC. | jeu, schéma, chargement |

Ordre conseillé : **U1, U2, U3, U4, U5**, puis U6, U7, U8. U1 à U5 n'ont besoin de rien d'autre.
U4 affiche « Continu » et « Ambiance » avec ce qui existe (haut-parleurs d'ambiance répétés) en
attendant U6 et U8. La série SO-V (SO-V1 niveau de sortie, SO-V2 catalogue de sons prêts) avance à
côté : SO-V2 remplit la bibliothèque de U2 sans changer l'interface.

## 5. Budget « Sons » : mesures et premières limites

Les trois mesures d'aujourd'hui restent (`export.audio`, `export.audio-recipes`, `export.audio-size`).
Limites proposées, **à confirmer par mesure sur vieux PC** (banc `tools/audio`) avant de les rendre
bloquantes : colonnes Très vieux PC, PC modeste, PC moyen, PC récent.

| Mesure | Ce qu'elle compte | Coût réel | Limites proposées |
|---|---|---|---|
| Sons continus | points et ambiances qui sonnent en boucle ou se répètent | une à six voix tenues chacun, tout le temps | 2 / 4 / 6 / 8 |
| Objets au son remplacé | objets dont au moins un son n'est pas celui d'origine | données seulement | compté, sans limite (pèse dans la taille) |
| Sons personnalisés | recettes du niveau et variantes | données, calcul au déclenchement | 4 / 8 / 12 / 14 (inchangé) |
| Taille des réglages | JSON des réglages audio | chargement | 1,5 / 3 / 5 / 8 Kio (inchangé) |
| Haut-parleurs | sources d'annonce | 12 notes au plus à la fois | 4 / 8 / 12 / 16 (inchangé) |
| Voix au pire | couches des sons continus + plus gros son déclenché | mixage | 16 / 24 / 32 / 32 (plafond du lecteur : 32) |
| Sons importés (U8) | poids des fichiers de l'auteur | téléchargement, mémoire décodée (§ 7) | 150 / 400 / 800 / 1 500 ko (§ 7) |

Le survol dit, pour chaque mesure, ce qui la fait monter et quoi faire (« 3 sons continus dans la
réserve : en retirer un ou réduire leur portée »).

## 6. Décisions de greg (2026-12-12)

1. **Largeur des panneaux** : commune à tout le Lab (le choix de U1).
2. **Sons d'action du robot** : sous un nœud « Robot » de l'arbre (fait par U2).
3. **Portée** : une par objet.
4. **Texte flottant** : une mécanique centrale à venir (U7) : communication avec ZIA quand le
   réseau le permet, message court sans interaction par un haut-parleur quand il n'y a pas de réseau
   pour le smartphone. **Le carnet n'est pas touché** (greg, 12 décembre, troisième message) : ce
   chantier ne traite que la gestion des événements sonores du jeu ; l'option « Son seul, sans
   sous-titre ni carnet » reste telle quelle.
5. **Ambiance importée** : le projet est en construction et en tests ; estimations et formats au § 7.

Reste ouvert : la vue 3D reste sous le plan, invisible. À mesurer : si elle se dessine encore, la
mettre en pause tant que Sons est ouvert (gain de CPU sur vieux PC).

## 7. Ambiance importée : formats très légers et estimations

Rien de ceci n'est codé : ce sont des estimations pour décider. Les poids sont des calculs
(débit × durée) ; la mémoire et le CPU restent à mesurer par le banc de U8.

### Trois familles, de la plus légère à la plus lourde

| Famille | Ce que l'auteur importe | Poids | Mémoire en jeu | Caractère | Coût à écrire |
|---|---|---|---|---|---|
| **a. Partition** jouée par le synthé du jeu | un fichier MIDI (`.mid`), converti dans le Lab en liste de notes ; ou des notes saisies | 1 à 3 Ko par minute et par voix, dans le fichier du niveau | aucune (pas d'échantillon) | boîte à musique, jouet, chiptune | séquenceur de notes dans le lecteur (voix réservées sur les 32), convertisseur MIDI côté Lab seulement |
| **b. Fichier compressé mono** | Opus (`.webm`, `.ogg`) ou MP3 | Opus 12 à 24 kbit/s : 90 à 180 ko par minute ; MP3 32 kbit/s à 22 kHz : 240 ko par minute | quelques centaines de ko en lecture continue ; 2,6 Mo par minute si décodé à 11 kHz ; **11,5 Mo par minute** si décodé tel quel (48 kHz mono) | radio, vieux haut-parleur ; vraie musique à 24 kbit/s | lecture continue par un élément audio, boucle avec fondu, limite de poids |
| **c. Module tracker** (`.mod`, 4 voix) | un module ProTracker | 10 à 150 ko pour plusieurs minutes, boucle comprise | le poids du fichier | Amiga, jeu rétro | lecteur `.mod` à écrire (3 à 5 ko gz estimés), mixage hors du fil principal, banc CPU |

À éviter : WAV (480 ko par minute même en 8 kHz 8 bits, acceptable seulement pour un effet de moins de
2 s), Vorbis (inutilisable sous 45 kbit/s, soit 340 ko par minute), AAC et FLAC (plus lourds ou
dépendants du système).

Deux pièges mesurables :

- **Mémoire.** `decodeAudioData` rend des échantillons en flottants à la fréquence du contexte audio,
  quel que soit le fichier : une minute mono à 48 kHz occupe 11,5 Mo, 23 Mo en stéréo. Parades :
  lecture continue pour tout ce qui dure (une musique à la fois), et décodage dans un contexte hors
  ligne à 11 025 ou 16 000 Hz pour les boucles courtes (les navigateurs doivent accepter 8 000 à
  96 000 Hz) : le grain « jouet » est gratuit et la mémoire divisée par quatre.
- **Navigateurs.** Opus se lit dans Chrome, Firefox et Edge. Dans Safari, le WebM Opus n'est régulier
  que sur les versions récentes et l'Ogg Opus reste à tester. Le MP3 se lit partout mais laisse un
  court silence en fin de boucle : fondu enchaîné obligatoire.

### Limites proposées par niveau

| Profil | Fichiers importés | Ce que ça contient | Boucles décodées en mémoire | Musiques à la fois |
|---|---|---|---|---|
| Très vieux PC | 150 ko | 1 min 15 d'Opus à 16 kbit/s, ou 37 s de MP3 à 32 kbit/s, ou un à trois modules | 1 Mo (23 s à 11 kHz) | 1 |
| PC modeste | 400 ko | 3 min 20 d'Opus, ou 1 min 40 de MP3 | 3 Mo (68 s) | 1 |
| PC moyen | 800 ko | 6 min 40 d'Opus, ou 3 min 20 de MP3 | 6 Mo | 2 (fondu enchaîné) |
| PC récent | 1 500 ko | 12 min 30 d'Opus, ou 6 min 15 de MP3 | 12 Mo | 2 |

Les partitions (famille a) ne comptent pas dans ces limites : elles pèsent dans la taille des réglages
audio (8 Kio au plus aujourd'hui, à relever à 16 Kio si la famille a est retenue).

### Recommandation

Commencer par la **partition** : elle garde le jeu entièrement synthétisé, ne coûte ni téléchargement
ni mémoire, et prolonge ce qui existe (la mélodie de 12 chiffres des haut-parleurs). Ajouter ensuite le
**fichier compressé mono** pour les ambiances enregistrées (vent, machine, voix lointaine), en Opus
16 kbit/s avec le MP3 32 kbit/s comme format de secours. Le **module tracker** ne vaut son lecteur que
si l'auteur veut ce son-là.

Pour préparer un fichier :

```bash
ffmpeg -i musique.wav -ac 1 -c:a libopus -b:a 16k -application audio musique.webm
```

```bash
ffmpeg -i musique.wav -ac 1 -ar 22050 -c:a libmp3lame -b:a 32k musique.mp3
```

## Mélodies plus agréables (lots SO-M, 2026-12-13)

Demande de greg du 13 décembre : « finir la partie son pour permettre la création de mélodies plus
agréables ». Première étape de la famille « partition » recommandée ci-dessus : tout reste synthétisé,
sans fichier ni mémoire en plus.

Avant : une mélodie était 12 chiffres au plus, une note de 0,4 s chacune, toujours le même bip en
triangle sur la gamme majeure. Les chiffres restent la mélodie (les claviers à code les comparent et le
sous-titre les écrit) ; un réglage facultatif `tune` du haut-parleur dit comment ils sonnent.

| Lot | Ce qu'il apporte |
|---|---|
| SO-M1 | Moteur : 6 instruments (bip d'origine, doux, carillon, marimba, flûte, orgue ; 1 à 3 oscillateurs par note), 4 gammes (majeure, pentatonique, mineure, blues), tonalité (±12 demi-tons), tempo (40 à 240), durée de chaque note (½ à 4 temps), accompagnement (basse tenue ou tierces), écho (un délai par sortie, partagé). L'annonce dure le temps de la mélodie. |
| SO-M2 | Atelier Sons : compositeur dans l'inspecteur du haut-parleur. Modèles prêts (Carillon d'accueil, Victoire, Mystère, Alerte douce, Berceuse, Bonjour robot), clavier des dix chiffres nommés dans leur gamme (un clic joue la note et l'ajoute), notes en ligne aussi larges que leur durée (un clic change la durée), ⌫, chiffres saisis au clavier, réglages. |
| SO-M3 | Complexe : le jingle d'accueil devient le « Carillon d'accueil » (4247, carillon, 110 / min, dernière note longue, écho). |
| SO-M4 | Silences : un silence (½ à 4 temps) après n'importe quelle note (`rests`), bouton 𝄽 et clic pour l'allonger ou le retirer. Le compositeur se joue aussi au clavier de l'ordinateur : un chiffre joue et ajoute sa note, Retour arrière retire la dernière. |
| SO-M5 | Musique d'ambiance : 32 notes au plus au lieu de 12 (un code de clavier reste ce que l'auteur en fait). Les notes d'une longue mélodie sont programmées au fil de l'eau, 2,5 s à l'avance : quelle que soit sa longueur, seules les notes à venir tiennent des oscillateurs. Modèle « Boîte à musique (ambiance) », 24 notes. Les notes du compositeur passent à la ligne. |
| SO-M6 | Vibrato de la flûte et de l'instrument « doux » : un seul oscillateur lent (5,5 Hz, ±12 cents) pour tout le lecteur, relié au désaccord de chaque note qui ondule et détaché à sa fin. |

Sans réglage, une mélodie sonne exactement comme avant. Schéma : un champ optionnel, pas de montée de
version.

### SO-U6 : bruits de fond en boucle (2026-12-13)

Premier pas du point sonore : un objet qui a des sons (porte, machine, haut-parleur, ventilation de
décor…) peut aussi **bourdonner en continu**. Champ optionnel `soundLoop` de l'objet : `kind`
(ventilation, machine, eau, vent, bourdon) et `gain` (0 à 1). Chaque son est synthétisé (bruit en
boucle filtré, lente respiration, ronflement grave pour la machine et le bourdon) : aucun fichier.

- **Jeu** : la session suit les sons continus 5 fois par seconde, avec la même portée, les mêmes murs
  et les mêmes portes que les autres sons. Seuls les **4 plus forts** jouent ; un son qui sort de
  portée s'éteint en fondu et libère ses nœuds. Rien dans l'éditeur, en pause ni en pilote auto.
- **Atelier Sons** : bloc « Bruit de fond » dans l'inspecteur, liste « En boucle » et bouton
  « Écouter 3 s ».
- **Complexe** : la ventilation de la salle de ZIA souffle en continu.
- **Point sonore** (suite, même jour) : « Ajouter » → « Point sonore (bruit de fond) » pose un
  haut-parleur **en coulisses** (rien à voir ni à heurter, il n'est pas dessiné en jeu) qui souffle
  en boucle, portée 6 m. Le schéma accepte en coulisses un haut-parleur qui a un bruit de fond (en
  plus des blocs logiques) ; choisir « Aucun » le fait sortir des coulisses. Une source qui a un
  bruit de fond est de type « Continu » ; l'export pour le jeu garde sa portée même sans mécanisme.
  Dans Complexe, la ventilation de l'étage de ZIA en est un.
- **Limite** : un objet sans mécanisme ni son déclenché n'apparaît pas dans la liste des sources.

### SO-U7 : voix de ZIA par un haut-parleur (2026-12-13)

La bulle flottante existait déjà (lots Z, docs/85) : sans réseau, ZIA parle par le haut-parleur le
plus proche de la pièce. Ajouté : son bip « nouveau message » sort **de ce haut-parleur**, avec sa
portée, les murs et les portes (même règle que les autres sons).

### SO-U8a : partition MIDI importée (2026-12-13)

Première marche de l'ambiance importée (§ SO-U8) : dans le compositeur du haut-parleur, « Importer un
MIDI » lit un fichier `.mid` **dans le Lab seulement** et en fait des chiffres et leur réglage `tune`.
Le jeu ne lit jamais de MIDI : il joue la mélodie avec son synthé, sans octet de plus.

- Seule la mélodie est gardée : la note la plus haute à chaque instant (un accord donne sa note du
  dessus, une note grave tenue dessous est l'accompagnement), batterie (canal 10) laissée de côté,
  les **32 premières notes**.
- Durées et silences arrondis au quart de temps (¼ à 4 temps), tempo du fichier (40 à 240).
- Gamme, tonalité et octave : celles qui jouent le plus de notes exactement ; une note hors de la
  gamme est jouée sur la plus proche, et l'atelier dit combien.
- Instrument, accompagnement et écho choisis avant l'import sont gardés.
- Formats 0 et 1 ; un MIDI en temps SMPTE est refusé avec un message.

### MUSIQUE-1 : musiques MIDI à quatre pistes (2026-12-22)

Suite de SO-U8a : un haut-parleur joue un morceau entier, avec accords, basse et batterie, dans l'un des
trois styles (Atelier, Console rétro, Salon). Voir docs/136. Le compositeur en chiffres reste pour les
annonces et les codes.
