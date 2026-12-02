# Inspecteur : ordre des sections, apparence, UV et objets spécialisés

Audit et plan du 2026-12-01. Ce document fixe l’ordre de l’inspecteur, fait l’inventaire de l’apparence (matériaux, textures, finitions) et prévoit le placement des textures (UV) ainsi que les réglages des objets spécialisés. Le guide d’usage reste [AGI-R Studio](20-agir-studio.md). Suite : audit de l’inspecteur entier et inspecteur contextuel (squelette unique, fiches par famille, connexions de l’objet) dans [docs/34](34-inspecteur-contextuel.md), qui prend le relais de l’ordre du § 1 : Nom et type, Apparence, Fonctionnement, Lecture (E), Place et taille. Le marquage et l’affichage n’ont plus qu’un seul éditeur (INS-1).

## 1. Ordre de l’inspecteur pour un objet (IA-1, livré)

| Ordre | Section | Contenu |
|---|---|---|
| 1 | **Nom** | Le nom de l’objet, en premier. Il s’applique en quittant le champ ou avec Entrée |
| 2 | **Apparence** | Couleur ou matériau par face (texture, teinte, motif, rotation, rugosité, émission, métal), marquage, passage sous le mobilier |
| 3 | **Interactions** | Réglages du type d’objet (lumière, console, terminal, disquette, interaction, capteur, logique…), panneau du joueur (manivelle, levier), lecture (Inspecter), signaux |
| 4 | **Emplacement et taille** | X, Y, Z, largeur, hauteur, profondeur. Chaque champ s’applique en le quittant ou avec Entrée. « Garder les proportions » relie deux ou trois axes : changer l’un change les autres dans le même rapport |

**Retiré de l’inspecteur** (rien n’est perdu) :
- Annuler et Rétablir : deux icônes dans la colonne d’outils de la vue (et Ctrl+Z, Ctrl+Y).
- Actions sur la sélection : menu « ⋯ » de la même colonne (dupliquer, supprimer, tourner, coucher, lier, délier, centrer la vue, masquer, verrouiller, isoler, tout afficher, aligner). Raccourcis : Suppr, R, K, Maj+K, H, L, I.
- « Télécharger la salle JSON » : « Exporter » dans l’en-tête.
- L’aide de l’édition : « ? » dans l’en-tête.
- L’éditeur JSON brut du mécanisme : chaque type aura ses réglages (§ 6). Le JSON reste visible à l’export.
- Le bouton « Appliquer à l’entité » : chaque champ s’applique seul.

Sans sélection, l’inspecteur montre la salle (dimensions, ambiance, lumière globale, départ du robot, batterie) et son câblage, comme avant.

## 2. Audit de l’apparence

| Réglage | Avant | Problème | Décision |
|---|---|---|---|
| Matériau | 16 matériaux procéduraux, textures importées, et les 6 images livrées pour les secrets visuels (`img-…`) | Les images d’énigme ne sont pas des matériaux : elles se posent sur un panneau d’affichage, avec un placement précis | Liste des matériaux = procéduraux + textures importées. Une face qui utilise déjà une image la garde (IA-2, livré). Les images rejoignent les panneaux d’affichage (IA-3) |
| Teinte, motif (m), rotation du motif | Teinte, taille du motif en mètres, rotation par quarts de tour | Pas de décalage, pas d’ajustement à la face, pas d’étirement non uniforme | Placement UV par face (IA-5) |
| Rugosité, émission, métal | Cases numériques « auto » sans aperçu | On ne voyait ni la valeur réelle, ni l’effet, et le métal assombrit sans explication | Curseurs qui montrent la vraie valeur (celle du matériau, notée « (matériau) », ou la vôtre), une ligne d’explication chacun, bouton « Valeurs du matériau » (IA-2, livré) |
| Couleur | Couleur du corps pour les modèles du kit et les mécanismes | — | Inchangé |
| Marquage | Texte, symbole, texture, œuvre, document ; visibilité ; indice | Mélange décor et énigme ; pas de mise en page du texte | Panneau d’affichage dédié (IA-6) |

**À quoi sert le métal.** Un métal renvoie son environnement plutôt que la lumière des lampes. Avec les reflets (profil Fluidité), il brille et reflète la salle. Sans reflets (profils Économique et Normal), il n’a presque rien à refléter et paraît plus sombre. On le garde pour l’acier, l’inox, la tôle. Pour la peinture, le bois et le plastique, il reste à 0. Une option moins coûteuse pour les anciens PC serait une image d’environnement fixe par salle, calculée une seule fois. Elle est à étudier et à mesurer avant de la proposer.

## 3. Textures adaptées (IA-3, IA-4)

- **IA-3 — ménage** :
  - les images de secrets visuels (`img-share-…`, `img-moire-…`) ne servent plus de matériau ;
  - le panneau d’affichage (§ 6) propose « Image » avec ces images et les textures importées, chacune placée par UV ;
  - les salles d’optique qui les utilisent passent à des panneaux, sans changer leur solution (test de rejeu).
- **IA-4 — nouveaux matériaux procéduraux** : générés en 256 px comme les autres, sans téléchargement, chacun avec sa rugosité et son métal par défaut. Proposition (8) :
  - linoléum ;
  - terrazzo ;
  - tôle ondulée ;
  - métal rouillé ;
  - sol caoutchouc à pastilles ;
  - pierre de taille ;
  - tissu acoustique ;
  - tôle perforée.

  Chacun : vignette, test de rendu sans erreur, budget mémoire inchangé (une texture par matériau utilisé).

## 4. Placement des textures (UV) — conception (IA-5)

Aujourd’hui, les UV sont en mètres et le motif est continu d’un mur à l’autre, réglé par la taille du motif et un quart de tour. Cela convient aux matériaux répétés (béton, carrelage). Ce n’est pas adapté à une image unique : affiche, plaque, écran, image d’énigme.

**Modèle (schéma v8, champ optionnel par face et pour toutes les faces)** :

```text
uv: {
  mode: 'tile' | 'fit',       // tile : motif répété en mètres (actuel) ; fit : l'image couvre la face
  offset: [u, v],             // décalage (m en tile, fraction de la face en fit)
  scale: [u, v],              // échelle non uniforme
  angle: degrés,              // rotation libre
  flip: [bool, bool]          // miroir horizontal / vertical
}
```

**Fenêtre « Placement de la texture »**, ouverte depuis l’Apparence (bouton sur la face choisie) :
- **Aperçu** : la face à l’échelle, la texture dessous, un cadre à glisser (déplacer), à poignées (échelle) et à anneau (rotation).
- **Champs** : décalage, échelle, angle, miroir.
- **Boutons rapides** : « Remplir la face », « Centrer », « Ajuster sans déformer », « Pavage 1 m ».
- **Annulation** : annuler et rétablir dans la fenêtre ; « Appliquer » donne une seule étape d’annulation dans l’éditeur.
- **Rendu** : le moteur calcule les UV à la génération des faces (`surfaces/geometry.ts`). Il n’y a aucun coût en jeu, et la fusion statique est conservée.
- **Tests** : calcul des UV (remplir, centrer, miroir, angle), migration v7 → v8, e2e (placer une image sur un panneau, l’export garde le placement).

## 5. Rugosité, émission, métal (IA-2, livré)

- **Rugosité** : de 0 (brillant) à 1 (mat).
- **Émission** : la face brille de sa texture même dans le noir. Elle n’éclaire pas les objets voisins : une vraie lumière s’ajoute avec une lampe.
- **Métal** : voir § 2.
- **Valeurs par défaut** : elles sont désormais des données du matériau (`finishDefaults`), partagées par le rendu et l’inspecteur.

## 6. Réglages des objets spécialisés (IA-6)

Chaque famille a sa section « Interactions » : des champs typés, un aperçu quand c’est utile, rien en JSON.

| Famille | Objets | Réglages prévus | Existe |
|---|---|---|---|
| Lumières | lampe, plafonnier, applique, spot | Intensité, portée, angle, température, allumée au départ, ombres, viser | ✅ |
| Portes | porte, porte du plan, sortie | Sens et course d’ouverture, vitesse, verrouillée au départ, ce qui l’ouvre (signal), sortie : salle suivante | 🟡 champs génériques |
| Actionneurs | interrupteur, bouton temporisé, levier, manivelle, coulisse, sélecteur | État initial, durée, crans (aperçu du panneau du joueur), libellé de l’action | 🟡 levier et manivelle ; le reste générique |
| Capteurs | plaque, plaque de poids, capteur de lumière, détecteur, zone, capteur d’orientation | Seuil, poids, ce qui est détecté, aperçu de la zone | 🟡 génériques |
| Objets à déplacer | bloc poussable, objet saisissable, miroir mobile | Poussable ou saisissable, poids logique, pas de rotation à la pince | ⬜ |
| Objets à collecter | clé, module, disquette, objet transporté | Nom dans l’inventaire, emporté d’une salle à l’autre, où il s’utilise (socle) | 🟡 disquette seulement |
| Panneaux d’affichage | affiche, écran, plaque, document | Texte (police, taille, couleur, fond, alignement), image (livrée ou importée, placement UV), document, révélé par une lampe, indice nécessaire | 🟡 œuvres et documents ; texte libre limité |
| Consoles et terminaux | console AGI-R, terminal | Visages, accueil, disquettes ; question, réponses, indice | ✅ |
| Logique | portes logiques, minuteries, séquences | Champs typés, aperçu des entrées et sorties | 🟡 génériques |

## 7. Lots et ordre

| Lot | Contenu | État |
|---|---|---|
| IA-1 | Ordre Nom → Apparence → Interactions → Emplacement et taille, proportions sur 2 ou 3 axes, actions dans « ⋯ », champs appliqués seuls | ✅ |
| IA-2 | Curseurs rugosité, émission, métal avec vraies valeurs et explications ; images d’énigme hors de la liste des matériaux | ✅ |
| IA-3 | Panneau d’affichage « Image (livrée ou importée) » choisie en vignettes. Les salles d’optique posaient déjà leurs images d’énigme sur des panneaux : aucune migration nécessaire | ✅ |
| IA-4 | Huit nouveaux matériaux procéduraux (24 en tout), chacun avec sa rugosité et son métal | ✅ |
| IA-5 | Placement UV (schéma v8, `content/uv.ts`) et fenêtre « Placement de la texture » | ✅ |
| IA-6 | Sections spécialisées. Livrées : porte (sens et distance d’ouverture, ce qui la commande), sortie, interrupteur, bouton temporisé, objet à collecter (emporté entre salles, socles qui l’attendent), socle (objet attendu), bloc à pousser (poids), plaque de poids (seuil), décor saisissable par la pince. À faire : texte libre des panneaux (police, taille, couleurs), capteurs (lumière, orientation, zone), logique | 🟡 |

Ordre recommandé : IA-5 avant IA-3, car le panneau d’affichage a besoin du placement. Puis IA-6 en commençant par les panneaux d’affichage et les portes. IA-4 peut avancer en parallèle.
