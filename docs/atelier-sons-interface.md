# Atelier Sons : chemin pour l'interface (lots SO-U)

Date : 2026-12-12. Demande de greg du même jour. Base : `claude/so-v5-moteur-son` (PR #155, lot SO-V5).
Ce document n'a pas de numéro : le numéro de doc et le préfixe de lot **SO-U** sont provisoires, à
confirmer par le coordinateur (docs/80 R8). Le guide de l'auteur reste `docs/75-atelier-sons.md`.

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
| **SO-U2** Gauche | Trouver une source sans chercher | Sources en arbre : étage, pièce, source ; nœud « Robot » pour les sons d'action ; nombre de sources par pièce ; recherche. Bibliothèque : tous les sons prêts (sons de base, variantes, puis catalogue SO-V2), écoute, « Affecter à la sélection ». Onglet « Ajouter » : haut-parleur, point sonore (U6), déplacer. Sortie du fichier unique : `left-pane.ts`. | Lab |
| **SO-U3** Droite | Tout régler pour l'objet choisi | Un bloc par **usage** de l'objet (activation, arrêt, choc, action du robot, bruit continu) : son affecté, écouter, éditer (modale), portée. Portée commune par défaut, « portée propre à cet usage » en option (question ouverte). Modale d'édition : onglets Simple, Couches, Variation ; rappel du coût. Sortie : `inspector.ts`, `recipe-dialog.ts`. | Lab, schéma si portée par usage |
| **SO-U4** Filtres du plan | Choisir ce que le plan montre | Quatre boutons icônes au-dessus du plan, cumulables : **Interaction** (tout objet qui peut faire du bruit quand on agit dessus), **Continu** (points déjà réglés qui sonnent tout le temps), **ZIA** (remplace « Système » : haut-parleurs où ZIA parle), **Ambiance** (musiques et sons ajoutés par l'auteur). Les sons d'action du robot quittent les familles pour le nœud « Robot » de l'arbre. Sortie : `sound-map.ts`. | Lab |
| **SO-U5** Budget | Voir ce que le son coûte | Ligne « Sons » à la place de la ligne du niveau : sons continus, objets au son remplacé, sons personnalisés, sons importés, taille des réglages. Survol : une jauge par mesure, le pire cas de voix simultanées, ce qui pèse le plus. Nouvelles mesures dans `content/resources` (§ 5). | Lab, moniteur |
| **SO-U6** Point sonore | Un point qui fait du bruit | Nouvel objet sans mesh : son continu (boucle avec fondu) ou déclenché (entrée, zone). Lecteur : voix tenues bornées, arrêt hors de portée. Champs optionnels : pas de nouvelle version de schéma. Scène de test et point dans Complexe. | jeu, schéma |
| **SO-U7** ZIA par haut-parleur | ZIA parle sans réseau | Rôle « ZIA » d'un haut-parleur ; texte court dans une fenêtre flottante près du haut-parleur (DOM projeté) ; bips de ZIA joués depuis le haut-parleur (SO-5 de docs/76) ; lien vers l'atelier ZIA. Après la fusion de la PR #154 (ZIA dans le jeu : bulle, réseau, téléphone), pour ne pas faire deux bulles. | jeu, Lab |
| **SO-U8** Ambiance importée | Musique et sons de l'auteur | Fichiers audio importés, rangés avec les ressources du niveau, décodés à la demande, bus séparé, boucle et fondu. ADR, banc mémoire et chargement sur vieux PC, limite de poids par profil. | jeu, schéma, chargement |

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
| Sons importés (U8) | poids des fichiers de l'auteur | téléchargement, mémoire décodée (≈ 10 Mo par minute en stéréo 44,1 kHz) | 0 / 150 / 400 / 1 000 ko, à fixer par l'ADR de U8 |

Le survol dit, pour chaque mesure, ce qui la fait monter et quoi faire (« 3 sons continus dans la
réserve : en retirer un ou réduire leur portée »).

## 6. Questions pour greg

- **Largeur des panneaux** : la même que dans Construire (un seul réglage pour tout le Lab, choix de
  U1 parce qu'il ne demande aucun code), ou une largeur propre à Sons ?
- **Sons d'action du robot** (pince, saut, photo) : d'accord pour les sortir des familles et les
  mettre sous un nœud « Robot » de l'arbre ?
- **Portée par usage** : une portée par objet suffit-elle (aujourd'hui), ou faut-il une portée par
  usage (une porte qui claque s'entend plus loin que son verrou) ? La seconde ajoute un champ
  optionnel et une ligne par usage dans l'inspecteur.
- **ZIA sans réseau** : le texte flottant remplace-t-il le sous-titre et le carnet pour ce
  haut-parleur, ou s'y ajoute-t-il ? Longueur maximale proposée : 80 caractères, 4 secondes.
- **Ambiance importée** : quels formats (OGG seul est le plus léger à supporter), quelle limite de
  poids par niveau, et la musique suit-elle le réglage de volume du joueur ou un réglage à part ?
- **Vue 3D pendant l'atelier** : elle reste sous le plan, invisible. À mesurer : si elle se dessine
  encore, la mettre en pause tant que Sons est ouvert (gain de CPU sur vieux PC) ?
