# 126 — L'onglet ZIA plus simple à utiliser (lots ZUX)

Demande de greg (2026-12-20, 8 h 24) : « continuer amélioration UX sur onglet Orchestrer et ZIA et
Animer pour les 7 prochaines heures ». Ce document porte la partie ZIA (Orchestrer et Animer ont leurs
propres fils). Cap fixé le 2026-12-19 (docs/108) : une seule logique en nœuds par IA, l'IA choisie en
haut à gauche, l'aperçu joueur dans l'inspecteur, plus rien du vieux terminal.

## Audit rapide (main 533b1cc, Complexe, écran 1366 × 768)

| # | Friction relevée | Lot |
|---|---|---|
| 1 | Le graphe s'ouvre « tout voir » : sur un dialogue de 12 nœuds, zoom 43 %, texte illisible | ZUX-1 |
| 2 | Molette : le zoom part du coin du graphe, pas du pointeur ; aucun repère du zoom ni bouton | ZUX-1 |
| 3 | Barre d'outils : icônes seules (💬 ☰ ⌨ ⏱ ☺ ◉ ⑂ ■) sous 700 px de large | ZUX-1 |
| 4 | Après un clic sur un nœud, Suppr ne fait rien (le dessin refait perd le focus) | ZUX-1 |
| 5 | Pas de copie de nœud : refaire deux branches qui se ressemblent = tout ressaisir | ZUX-1 |
| 6 | Un graphe déplacé à la main ne se range plus | ZUX-1 |
| 7 | La liste montre tous les dialogues, quelle que soit l'IA choisie en haut | ZUX-2 |
| 8 | Deux sélecteurs « ZIA / vide » à côté de « ＋ Dialogue » : on ne sait pas ce qu'ils font | ZUX-2 |
| 9 | « Modèles en un clic » crée encore des Échanges (ancien format) ; les modèles de dialogue sont cachés dans le sélecteur « vide » | ZUX-2 |
| 10 | Inspecteur, rien de choisi : l'essai prend toute la hauteur, le nom du dialogue est sous la ligne de flottaison | ZUX-3 |

## ZUX-1 — Un graphe lisible et rapide à modifier

- À l'ouverture, le graphe s'affiche **lisible** (zoom ≥ 85 %) : entier s'il tient, sinon à partir
  du départ, le reste à un glisser. « ⤢ Tout voir » (ou touche F) le rétrécit en entier.
- Zoom en bas à droite, comme une carte : − / valeur en % (clic = 100 %) / +. La molette zoome
  autour du pointeur. Touches du graphe : + − 0 F.
- **Double clic sur le fond** : un message à cet endroit (relié après le nœud choisi si sa sortie
  est libre).
- **⧉ Dupliquer** (Ctrl+D) : la copie mène aux mêmes suites (deux réponses qui rejoignent la même fin
  en un geste). **▦ Ranger** : les nœuds en colonnes depuis le départ (Annuler remet les places).
- Le nœud choisi garde le clavier : Suppr le retire, Ctrl+D le copie, Échap le désélectionne.
- Les mots de la barre d'outils restent visibles jusqu'à 560 px de large (la barre passe sur deux
  lignes au besoin).

Données : aucune nouvelle. `duplicateNode` et `tidyDialogue` (src/content/dialogue-edit.ts) ne
produisent que des dialogues valides du schéma existant.

## ZUX-2 — Le volet gauche suit l'IA choisie

- La liste de gauche ne montre que les dialogues de l'IA choisie en haut (« Dialogues de Roux (2) ») ;
  « Toutes les IA (N) » les montre tous. Ouvrir un dialogue, ou cliquer son onglet, choisit son IA en
  haut : sa voix, ses écrans et sa liste suivent.
- Plus de sélecteurs « ZIA / vide » : « ＋ Dialogue de <IA> » (bordure à sa couleur) crée un dialogue
  vide pour l'IA choisie ; « Modèles… » ouvre la section **Modèles**.
- Section « Modèles » (ex « Modèles en un clic ») : les conversations toutes faites en cartes (nom,
  suite de nœuds en pastilles colorées, résumé, « Créer pour <IA> ») ; un clic crée le dialogue dans
  la voix de l'IA choisie et l'ouvre dans le graphe. Les anciens modèles d'échanges restent dessous,
  repliés, tant que des niveaux ont des échanges (choix DG-4).

## ZUX-3 — Inspecteur : l'essentiel d'abord

- Rien de choisi : nom du dialogue, IA qui parle et « Lancé par » en tête, puis l'essai de la
  conversation (DG-3), puis ce qu'il envoie à la logique.
- Message choisi : aperçu joueur, puis **ce qu'elle dit** (réplique type ou texte), canal, humeur ;
  « Image et direction » replié (ouvert s'il y en a) ; « Qui » et le nom du nœud en bas.
- À l'ouverture, le premier dialogue de l'IA choisie s'ouvre ; si elle n'en a pas, le premier du
  niveau, et son IA devient l'IA choisie (liste, graphe et voix parlent de la même IA).
- Section Modèles : la colonne de droite résume les dialogues du niveau (un clic en ouvre un).

## ZUX-4 — Complexe : une conversation par IA

`parties/99-zux-dialogues.ts` : chaque IA a au moins un dialogue (ZIA 3, Roux 1, Bleu, Gris, Rouge),
tous lancés par Orchestrer. Quand Rouge se fâche (après avoir recadré Roux, parties/99-orchestrer-ia),
Bleu pose une question au téléphone ; ses deux réponses rejoignent la même suite. « Oui » → Gris
demande d'écrire où est la caisse (« rouge » → Roux remercie) ; « Non » → Rouge grogne par le
haut-parleur. Le graphe de Bleu n'a pas de places : il s'ouvre rangé par profondeur.

## ZUX-5 — Les outils de l'IA choisie

- Le titre du groupe de sections prend le nom et la couleur de l'IA choisie en haut.
- « Échanges », « Quand le joueur écrit » et « Humeurs et affection » sont propres à ZIA (décisions
  901-902) : ils ne se montrent que quand ZIA est choisie ; sinon une ligne le dit et la page revient
  aux dialogues. Dialogues, Modèles et Répliques types restent pour toutes.

## ZUX-6 — Lâcher un fil dans le vide

Une sortie glissée puis lâchée sur le fond ouvre un petit menu « Ajouter ici » : un nœud de chaque
sorte, créé à cet endroit et relié (il prend la place de la suite d'avant, qu'il continue) ; « ✂
Détacher » si la sortie menait déjà quelque part ; Échap ou « Annuler » ferme sans rien changer.
Avant, lâcher dans le vide détachait la sortie sans prévenir.

## ZUX-7 — Clavier et double clic

- Flèches → / ← sur un nœud choisi : le nœud suivant / celui d'avant dans la conversation ; le graphe
  se décale pour le montrer.
- Double clic sur un nœud : le curseur va dans ses mots (texte du message, question, première
  réponse ; sinon son premier réglage). Le graphe se redessine au premier clic : le double clic est
  reconnu à l'heure des deux clics (`event.timeStamp`), pas à celle de leur traitement.

## ZUX-8 — Essayer à partir d'un nœud

▶ avec un nœud choisi joue la conversation à droite **à partir de ce nœud** (« Essai à partir de
« deux » », bouton « Depuis le départ »). Choisir un autre nœud remet l'essai au départ.

## ZUX-9 — Le graphe suit l'IA choisie

Choisir un visage en haut à gauche montre dans le graphe un dialogue de cette IA (un de ses onglets
ouverts, sinon son premier dialogue). Si elle n'en a pas, le centre le dit (« Gris n'a pas encore de
dialogue… ») au lieu de laisser le graphe d'une autre IA à côté de sa liste. Seule la toute première
ouverture de la page choisit l'IA d'après le premier dialogue du niveau (ZUX-3).

## ZUX-10 — Répliques types dans la voix de l'IA choisie

« Répliques types » parle de l'IA choisie en haut : chaque carte montre ses phrases (« voix de
Bleu »), la fiche ses trois tons d'abord, puis le même sens dans la bouche des quatre autres (ZIA
comprise). « Utilisée par » compte enfin les messages des dialogues (« Ce qu'elle dit »), plus
seulement Orchestrer et les vieux programmes de terminal. « Réécrire pour ce niveau » part des
phrases de l'IA choisie.

## ZUX-11 — Écrans et voix sous les sections

Les volets repliés « Écrans et qui ils montrent » et « Voix de <IA> » quittent le haut de la colonne
de gauche : ils passent sous la liste des dialogues (`[data-cast-extras]`), au-dessus des Lieux de
ZIA. Ouvrir la voix (une dizaine de curseurs) ne repousse plus les sections et la liste hors de
l'écran ; en haut restent les visages et la ligne de l'IA choisie.

## ZUX-12 — Dialogues que rien ne lance

Dans la liste de gauche, un dialogue qu'aucune réaction d'Orchestrer ne lance porte la marque
« pas lancé » (infobulle : ajouter l'action « Lancer le dialogue » dans Orchestrer). Avant, il
fallait l'ouvrir pour le lire dans « Lancé par ».

## ALL-IA — Les cinq IA ont les mêmes outils (greg, 2026-12-20 23 h 49)

> « Les 5 ZIA n'ont pas les mêmes outils / capacités / réglages dans le volet de gauche ! Ce que fait
> ZIA, tous les autres doivent pouvoir le faire (et adapté à leur personnalité). »

ZUX-5 cachait Échanges, Quand le joueur écrit et Humeurs et affection hors de ZIA (réponses 901-902 :
affection et téléphone propres à ZIA). Cette demande les remplace : les six sections sont là pour
chaque IA choisie, et chacune lit et écrit les données de cette IA.

- **Affection par IA** : `ZiaState.affections` (Rouge, Bleu, Gris, Roux ; ZIA garde `affection`),
  `affectionOf(who)`, `setAffectionOf`. Un message (`affection` d'une étape `zia` avec `who`), un
  nœud Humeur d'un dialogue, un mot-clé changent l'affection de l'IA qui parle. Le ton de ses
  répliques types suit son affection, comme pour ZIA. La condition `ziaAffection` prend un `who`
  facultatif (« Affection de Bleu » dans le nœud Condition des dialogues et les phrases d'Orchestrer).
- **Quand le joueur écrit, par IA** : un mot-clé porte `who` (absent : ZIA) ; `fallbacks` donne la
  phrase par défaut des autres (sinon une phrase dans leur voix, `CAST_FALLBACKS`). Les compteurs
  de la conversation sont par IA (`heardBy`), la condition `ziaHeard` prend aussi `who`. Limite
  relevée de 32 à 128 entrées pour les cinq IA ensemble (champs facultatifs, pas de migration).
- **Remplacé le 2026-12-25 par la base de discussion ([docs/192](192-base-de-discussion-des-ia.md))**. Personnalité de base dans sa voix : `content/cast-keywords.ts`, `commonKeywordsOf(who)` : les
  mêmes familles et la même logique que ZIA (insultes en escalade jusqu'à bouder, excuses qui
  réparent, tendresse selon l'affection…), d'autres mots et une autre sensibilité : Rouge directeur
  bourru dur à contenter (affection × 0,5), Bleu mécano sympa (× 1), Gris observateur laconique
  (× 0,4), Roux fonceuse qui s'attache vite (× 1,6). Lab seulement (bouton « + Personnalité de base »).
- **Téléphone du jeu** : quand plusieurs IA ont des mots-clés, leurs noms s'affichent au-dessus du
  champ (`[data-zia-to]`) ; par défaut le joueur écrit à la dernière IA qui lui a écrit. L'action
  `zia-type` prend `to`. L'en-tête montre l'humeur et l'affection de l'IA à qui il écrit.
- **Lab** : Échanges filtrés par IA (propriétaire = qui écrit le premier message ; « + Échange »,
  « + Bleu dit », la question et ses réponses écrites par elle), affection réglable pour toutes ;
  Humeurs et affection avec son visage, ses répliques et ce qui change son affection (échanges,
  mots-clés, nœuds Humeur des dialogues) ; Quand le joueur écrit avec ses entrées, sa phrase par
  défaut et un essai à son nom.
- **Complexe** : `parties/99-zia-toutes.ts`. Après une minute, Bleu puis Roux disent qu'on peut leur
  écrire ; au téléphone (C), choisir un nom au-dessus du champ. Rouge prend le code « rapport » :
  refusé tant que son affection est sous 55, accepté après deux « merci ».

## Suite possible

- Recherche de nœud (« Aller à… ») dans les grands graphes.
- Sélection de plusieurs nœuds (déplacer ou copier une branche entière).
- Retirer la section « Échanges » quand plus aucun niveau publié n'en a (choix DG-4).
- Orchestrer : choisir l'IA dans les conditions « Affection » et « A entendu » (le fil Orchestrer ; les données le permettent déjà).
