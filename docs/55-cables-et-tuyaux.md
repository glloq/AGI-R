# 55 — Câbles et tuyaux : tracés en 3D sur le socle des lignes au sol

Date : 2026-12-07. Statut : **étude, rien n'est codé**. Décision : [ADR 0130](adr/0130-cables-et-tuyaux.md) (proposé). Socle : [docs/54](54-lignes-au-sol.md) et [ADR 0128](adr/0128-traces-et-lignes-au-sol.md).

Deuxième famille du système de **tracés**, après les lignes au sol (lots L0 à L3 faits). Les câbles et les tuyaux sont du **décor** dans un premier temps. Le format prévoit qu'un câble puisse plus tard montrer une liaison de signal (§ 8).

Tous les chiffres sont des **estimations**. Le lot T0 les remplacera par des mesures sur une scène de qualification.

## 1. Ce qu'on veut

- Poser dans la vue 3D de « Construire » des câbles et des tuyaux qui courent sur les murs, les plafonds, les sols et les objets, d'un point à un autre.
- **Câble** : souple, il passe par les points cliqués et pend un peu entre deux attaches.
- **Tuyau** : rigide, en segments droits à 90° par défaut, avec des coudes arrondis faits automatiquement.
- Le même outil que les lignes au sol, avec les mêmes gestes : un clic par point, Entrée termine, Échap abandonne, poignées sur les points, une seule annulation par geste.
- **Low resource** : rien à calculer à chaque image, un seul appel de dessin pour tous les tubes du niveau, code chargé seulement si le niveau en a.

## 2. Ce qu'on reprend des lignes au sol

| Déjà fait (L0–L3) | Repris tel quel | Nouveau pour les tubes |
|---|---|---|
| Tableau `routes`, champ `profile` | oui | profils `cable` et `pipe`, points en 3D |
| Module de rendu chargé à la demande | oui, même chargeur | générateur de tubes, dans un second module à la demande |
| Un maillage, couleurs par sommet, un matériau | oui | matériau sans décalage de profondeur (§ 4.3) |
| Outil « Ligne au sol » (`T`), barre, poignées, commit de l'éditeur | oui | choix du profil dans la barre, clic sur toute surface avec sa normale |
| Export du jeu sans données d'édition | oui | rien à retirer : un tube n'a pas d'ancres séparées |
| Évitement A\* au sol | **non** | pas d'évitement en 3D (§ 6.4) |

## 3. Données

Deux nouveaux profils dans `routes`, en schéma **v56** (migration v55 → v56 identique : aucun champ obligatoire n'apparaît).

```jsonc
{
  "id": "cable-1",
  "profile": "cable",
  "color": "black",            // palette fermée des câbles (§ 3.1)
  "radius": 0.012,             // 5 mm à 3 cm
  "sag": 0.15,                 // 0 à 0,5 : creux entre deux attaches, en part de la portée
  "points": [[x, y, z], ...]   // 2 à 32 points, posés sur une surface et décalés du rayon
}
{
  "id": "pipe-1",
  "profile": "pipe",
  "color": "green",            // palette fermée des tuyaux (§ 3.1)
  "radius": 0.04,              // 1,5 à 15 cm
  "clamps": true,              // colliers de fixation, environ 1 par mètre
  "points": [[x, y, z], ...]   // 2 à 32 points ; les coudes sont calculés entre eux
}
```

- Les points sont ceux que le jeu dessine. Pour un tube, il n'y a pas de tronçon calculé entre deux clics, donc pas d'`anchors` à garder pour l'édition.
- Limites : 32 points par tube, et le plafond actuel de 32 tracés par niveau, partagé par tous les profils.
- Un tube n'est pas une entité : il n'entame pas la limite de 150 objets par salle.

### 3.1 Couleurs

Comme pour les lignes, des **palettes fermées**. Elles garantissent un contraste lisible et un tube sans texture.

- **Câbles** : noir, gris, rouge, bleu, jaune, vert-jaune (terre).
- **Tuyaux**, d'après les couleurs d'identification des fluides : vert (eau), rouge (incendie), jaune (gaz), bleu (air), gris (vapeur ou divers), orange (huile ou acide), plus métal brut.

## 4. Rendu

### 4.1 Géométrie

Un tube est une suite d'**anneaux** reliés par des quadrilatères. Le nombre d'anneaux dépend de la courbure : une portée droite n'en a que 2.

| Élément | Côtés | Triangles |
|---|---|---|
| Portée droite de câble | 5 | 10 |
| Portée de câble qui pend (environ 6 anneaux) | 5 | 50 |
| Portée droite de tuyau | 8 | 16 |
| Coude de tuyau à 90° (3 anneaux de plus) | 8 | 48 |
| Collier de tuyau | 8 | 32 |
| Câble de 8 m sur 5 points | 5 | environ 250 |
| Tuyau de 6 m, 4 coudes, 6 colliers | 8 | environ 400 |
| **Salle chargée : 15 câbles et 6 tuyaux** | | **environ 6 000** |

- **Câble** : courbe de Catmull-Rom centripète qui passe par les points, plus un creux parabolique entre deux points (`sag` × portée horizontale ; aucun creux sur une portée verticale). Le nombre d'anneaux d'une portée suit l'angle parcouru : au plus 8.
- **Tuyau** : segments droits, et un coude en arc de rayon 1,5 × diamètre à chaque point intérieur. Si deux points sont trop proches pour le coude, le coude rétrécit.
- **Bouts** : ils s'enfoncent de leur rayon dans la surface où ils sont posés, donc pas de bouchon. Un bout qui ne touche rien a un bouchon simple (côtés − 2 triangles).
- Normales lissées le long du tube et autour de lui. Pas de texture, pas d'UV.

### 4.2 Appels de dessin

- **Un maillage pour tous les tubes du niveau**, avec un seul matériau et les couleurs par sommet : **+1 appel de dessin par niveau** qui a des tubes, quel que soit leur nombre.
- Les tubes reçoivent les ombres et ne projettent pas d'ombre en v56. Les tuyaux épais pourront en projeter plus tard, après mesure.
- Pas d'ombre de contact (docs/03).

### 4.3 Pourquoi pas le maillage des lignes au sol

Le matériau des lignes au sol a un décalage de profondeur (`polygonOffset`) pour ne pas scintiller avec le sol. Sur un tube, ce décalage le ferait passer devant les bords des murs où il entre. Les tubes ont donc leur propre matériau, et leur propre appel de dessin.

### 4.4 Profils de qualité

- Le trajet, la couleur et le rayon ne changent jamais avec le profil.
- Si les mesures le demandent, le profil Éco passe à 4 côtés pour les câbles et à 6 pour les tuyaux : environ −30 % de triangles.

### 4.5 Coût estimé

| Poste | Estimation |
|---|---|
| Appels de dessin | +1 par niveau avec des tubes |
| Triangles | environ 6 000 pour une salle chargée (20 % du budget Éco de 30 000) |
| Mémoire GPU | environ 150 ko pour la salle chargée (géométrie indexée) |
| Processeur, chargement | moins de 2 ms pour la salle chargée |
| Processeur, image | rien |
| Module de rendu, à la demande | environ 2,5 ko gz, seulement si le niveau a des tubes |
| Premier téléchargement du jeu | environ +0,3 ko gz pour le schéma (§ 7) |
| Studio | environ 4 ko gz, dans le module d'édition du Lab |

## 5. L'outil dans « Construire »

C'est l'outil « Ligne au sol » (`T`), renommé **« Tracé »**, avec trois profils dans sa barre : **Ligne au sol**, **Câble**, **Tuyau**.

### 5.1 Poser un tube

1. On choisit le profil, la couleur et le rayon dans la barre.
2. Un clic sur une surface (sol, mur, plafond, objet) pose un point.
   - Le clic vise la boîte de l'objet (`pickHit`, sans lecture de pixels GPU), et la normale est celle de la face touchée.
   - Le point est décalé du rayon le long de la normale : le tube ne s'enfonce jamais dans la surface.
   - Aimant : grille de 5 cm dans le plan de la surface.
3. L'aperçu du tube suit le pointeur.
4. Entrée ou double-clic termine. Retour arrière retire le dernier point. Échap abandonne.

### 5.2 Tuyaux à 90°

- Par défaut, chaque segment de tuyau est **parallèle à un axe**, comme une vraie installation. Le nouveau point garde deux coordonnées du précédent : celles de l'axe le plus proche de la direction du pointeur.
- `Maj` maintenu : segment libre.
- Si le point visé n'est pas sur l'axe, l'outil ajoute un coude : un segment le long de la surface, puis un segment vers le point.

### 5.3 Câbles

- Le câble passe par les points cliqués, sans contrainte d'angle.
- Un curseur **« Mou »** règle le creux de tout le câble. À 0, il est tendu.

### 5.4 Modifier un tube

Ce sont les gestes des lignes au sol :
- un clic sur un tube le choisit (rayon contre capsules, analytique) ;
- chaque point a une poignée, qu'on fait glisser le long des surfaces ;
- Alt + clic sur une portée insère un point ;
- `Suppr` retire le point choisi, ou le tube entier s'il n'en reste que deux ;
- changer la couleur, le rayon, le mou ou les colliers : une seule annulation.

## 6. Ce que le système ne fait pas en v56

- **Collision** : les tubes sont du décor et le robot passe au travers. Un tuyau au sol sur le trajet du robot donne un avertissement dans la vérification du niveau.
- **Suivre un objet déplacé** : un tube posé sur un objet ne le suit pas quand on le déplace. Les **ports** (§ 8) régleront ça.
- **Bouger en jeu** : un tube posé sur une trappe ou un tiroir ne bouge pas avec eux.
- **Évitement automatique en 3D** : il demanderait une grille en volume, chère pour un gain faible. Les tubes suivent les murs, où il y a peu d'obstacles, et l'auteur choisit le trajet point par point.
- **Chemins de câbles** (profil en U plat) : c'est un troisième profil, à faire après les mesures de T0.

## 7. Paquet du jeu

Le jeu est à **401,7 ko gz** pour un plafond de 402 ko (ADR 0129). Le schéma des tubes ajouterait environ 0,3 ko au premier téléchargement. Deux voies sont possibles :

- **A. Garder la validation des tracés dans le schéma de la salle**, et relever le plafond de 1 ko par un ADR.
- **B. Valider les tracés dans le module de rendu chargé à la demande** (recommandé).
  - Dans le jeu, le schéma de la salle n'accepte que des objets `{ id, profile }` dans `routes`, sans les détailler.
  - Le module à la demande valide chaque tracé avec le schéma complet avant de le dessiner. Un tracé invalide est ignoré et signalé dans la console, comme les autres erreurs de contenu.
  - Le Studio garde la validation complète : à l'import, dans la vérification du niveau et à l'export.
  - On gagne environ 0,4 ko gz, le schéma actuel des lignes au sol, au lieu d'en perdre 0,3. Le jeu redescend vers 401,3 ko.
  - C'est toujours une validation à la frontière : avant tout usage des données.

## 8. Plus tard : ports et câbles de signal

- **Ports** : certains objets du kit (baie serveur, panneau de brassage, prise industrielle, vanne, réservoir, générateur, transformateur) déclarent des points d'attache. Un tube dont un bout est sur un port **suit l'objet** quand on le déplace dans le Studio, dans le même commit, comme le recalcul des lignes au sol.
- **Câble de signal** : un câble relié à une liaison existante (`links`) s'allume avec le signal.
  - Il sort du maillage commun : **+1 appel par câble**, au plus 8 par niveau.
  - Il devient un **indice** : aucun profil ne doit le masquer, il faut une représentation de secours et un test de lisibilité (AGENTS.md).

## 9. Découpage du code

| Module | Côté | Rôle |
|---|---|---|
| `content/room.ts`, `room-migrations.ts` | partagé | profils `cable` et `pipe`, v56 |
| `rendering/tube-mesh.ts` | jeu, à la demande | générateur pur, sans Three.js : anneaux, Catmull-Rom et creux, coudes, colliers, bouts |
| `rendering/tubes.ts` | jeu, à la demande | maillage Three.js et matériau ; chargé seulement si le niveau a un tube |
| `content/tube-route.ts` | Studio | pur : clic sur une surface avec sa normale, décalage, contrainte d'axe, test de clic sur un tube |
| `apps/floor-line-tool.ts` → outil « Tracé » | Studio | profils dans la barre, poignées en 3D |

## 10. Lots, tests et qualification

| Lot | Contenu | Tests |
|---|---|---|
| **T0** | Schéma v56 et migration, validation (§ 7), générateur de tubes, rendu à la demande, scène de qualification du Lab | Unitaires : triangles par cas, portée droite en 2 anneaux, coudes sans retournement, déterminisme, limites du schéma ; navigateur : la scène compte 1 appel de dessin pour les tubes, la salle tient sans leur module. **Mesures** : triangles, temps de génération, ko gz |
| **T1** | Outil « Tracé » : profils, clic sur surface et normale, tuyaux à 90°, mou, poignées, insertion, annulation | Unitaires de `tube-route` ; navigateur : poser un câble sur un mur et un plafond, un tuyau à 90°, glisser un point, annuler |
| **T2** | Avertissement « tuyau sur le trajet du robot », affichage dans le plan 2D et ligne « tracés » du Resource Monitor (avec L4) | Unitaires et navigateur |
| **T3** | Ports des objets du kit ; tuyaux solides (une boîte par segment droit) ; câbles de signal, plafond de 8, test de lisibilité | À détailler après les mesures de T0 |
