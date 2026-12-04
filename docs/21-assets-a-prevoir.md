# Assets à prévoir pour le gameplay complet

Date : 2026-11-30. Liste de travail pour le kit low poly (procédural, `src/rendering/kit/assets.ts`, remodelable dans Blender via le pack de kit) et pour les contenus de données (œuvres, visages, matériaux). Elle part de la vision ([01](01-vision.md)), des familles de mécaniques ([04](04-mechanisms.md)) et de la console ([19](19-terminal-interactif.md)).

Légende — **État** : ✅ existe dans le kit · 🟡 existe mais à améliorer ou générique · ⬜ à créer. **Mécanique** : contrat moteur déjà disponible (sinon le mécanisme est à créer avant l’asset, règle « moteur avant campagne »). **Priorité** : P1 nécessaire aux six salles prévues, P2 enrichit les énigmes, P3 décor et ambiance.

Suite de cette liste pour le décor de bureau, technique et signalétique, avec l’avancement lot par lot : [docs/38](38-nouveaux-assets-decor.md).

Règles communes : échelle humaine (R‑01 = 38 cm), budget de triangles du kit (test `asset-kit`), un matériau de corps + un émissif, avant de l’objet en +Z, boîte de collision exacte (ou `colliders` pour passer dessous), jamais d’indice nécessaire porté uniquement par une texture réduite en mode économique.

## 1. Robot R‑01 et ses modules

| Asset | État | Mécanique | Priorité | Notes |
|---|---|---|---|---|
| R‑01 low poly (< 600 triangles) | ✅ | corps, tête, lampe, pince | P1 | Silhouette validée ; variante d’usure possible |
| Pince (mâchoires visibles) | ✅ | saisir/poser | P1 | |
| Jumelles (module visible sur la tête) | ⬜ | zoom existant | P2 | Signale la capacité active |
| Filtre UV / lampe UV | ⬜ | révélation « sous une lampe » existante | P2 | Variante de la lampe frontale (couleur) |
| Aimant | ⬜ | à créer (attraction d’objets métal) | P3 | Capacité future (vision) |
| Laser de visée | ⬜ | rayons existants | P2 | Module du projecteur |
| Microphone / capteur thermique | ⬜ | à créer | P3 | |
| Batterie (jauge au dos) | ✅ | batterie | P1 | |
| Station de recharge | ⬜ | batterie (zone qui recharge) à créer | P2 | Socle au sol avec voyant |

## 2. Architecture et circulation

| Asset | État | Mécanique | Priorité | Notes |
|---|---|---|---|---|
| Murs, sol, plafond à matériaux par face | ✅ | surfaces | P1 | 16 matériaux procéduraux + textures importées |
| Cloison, pilier, poutrelle, conduites | ✅ | solides | P1 | |
| Porte industrielle, obturateur | ✅ | porte | P1 | |
| Porte battante de bureau (avec poignée basse pour R‑01) | ⬜ | porte (pivot) à créer | P1 | Aujourd’hui les portes coulissent |
| Trappe au sol / chatière pour robot | ✅ | porte + passage bas | P1 | Chatière `robot-flap` et prefab `robot-flap` (lot 22, docs/38) |
| Grille de ventilation praticable (conduit à 35 cm) | ✅ | passage bas existant | P1 | Grille vissée `vent-cover` et vis `screw-socket`, prefab `vent-passage` (lot 22) |
| Rampe, marche, plateforme, échelle murale | ✅ | terrain | P1 | |
| Ascenseur / monte-charge | ✅ | ascenseur | P1 | Cabine et garde-corps à détailler (🟡) |
| Escalier humain (infranchissable sans rampe) | ⬜ | terrain | P2 | Obstacle d’échelle |
| Fenêtre intérieure / vitre | ⬜ | transparence à créer | P2 | Verre : nouvelle règle de lumière |
| Rideau, store | ⬜ | obturateur | P3 | Occulte une lumière |
| Sortie / trappe de sortie | ✅ | sortie | P1 | |

## 3. Mécanismes interactifs

| Asset | État | Mécanique | Priorité | Notes |
|---|---|---|---|---|
| Interrupteur mural, bouton champignon, bouton temporisé | ✅ | signal | P1 | Versions murales à hauteur du robot : `wall-switch`, `wall-button` (lot 22) |
| Levier, manivelle, engrenage, coulisse | ✅ | angles | P1 | |
| Plaque au sol, plaque de poids, bloc poussable | ✅ | masse | P1 | |
| Socle de module, module, clé, serrure | ✅ | socle/objet | P1 | |
| Coffre à code (prefab) | ✅ | terminal + porte | P1 | Modèles dédiés `safe-body` et `safe-door`, prefab `model-safe` (lot 22) |
| Tiroir / armoire qui s’ouvre et révèle un objet | ⬜ | conteneur à créer | P1 | Très demandé en escape game |
| Cadenas à molettes (code 3–4 chiffres) | ✅ | molettes = manivelles à crans + comparateurs | P1 | `padlock-body`, `padlock-dial`, prefab `combination-padlock` (lot 22) ; sans anse mobile |
| Disques concentriques (cryptex mural) | ⬜ | angles + fenêtre angulaire | P2 | |
| Balance à deux plateaux | ⬜ | plaques de poids | P2 | |
| Pupitre de fusibles (insérer/retirer) | ⬜ | socles multiples + logique | P2 | |
| Tableau électrique à câbles (relier deux bornes) | ⬜ | liaisons à créer en jeu | P3 | |
| Horloge réglable (aiguilles = indice d’heure) | 🟡 | manivelle | P2 | L’horloge actuelle est décorative |
| Robinet / vanne | 🟡 | levier | P3 | Décor aujourd’hui |

## 4. Optique, photo et lumière

| Asset | État | Mécanique | Priorité | Notes |
|---|---|---|---|---|
| Projecteur, miroir cerclé, détecteur, filtre RGB | ✅ | optique | P1 | |
| Émetteur laser, support de lentille | ✅ | rayons | P1 | Lentille réfractive non simulée |
| Lentille convergente / prisme | ⬜ | réfraction à créer | P2 | |
| Écran de projection enroulable | ⬜ | surface de projection | P2 | |
| Silhouette à ombre, lampes de pièce (6 styles) | ✅ | ombres, capteurs | P1 | |
| Lampe UV murale | ✅ | révélation « sous une lampe » | P1 | `uv-lamp`, prefab `uv-clue` (lot 22) |
| Plaque à moiré, trames de chiffre | ✅ | photo | P1 | |
| Anamorphose (dessin éclaté lisible d’un point) | ⬜ | marquages répartis + point de vue | P2 | Faisable avec plusieurs marquages |
| Polariseur (deux plaques tournantes) | ⬜ | filtres + angle | P3 | |

## 5. Informatique et IA

| Asset | État | Mécanique | Priorité | Notes |
|---|---|---|---|---|
| Console AGI‑R (visages, disquettes, image) | ✅ | console | P1 | Galerie, scan et audio à faire |
| Disquettes (accès, mémoire, image, corrompue) | ✅ | objet + console | P1 | Étiquettes illustrées (🟡) |
| Terminal à questions | ✅ | terminal | P1 | |
| Clavier mural / digicode | ✅ | terminal | P1 | Digicode à écran `digicode` (lot 22) |
| Baie serveur, unité centrale, écran | ✅ | décor | P3 | Écrans allumés avec contenu (🟡) |
| Imprimante (sort un document) | ✅ | `printer` (v29) | P2 | Lot 25 : imprimante de bureau du kit (`printer`, fente déclarée), feuille = marquage caché jusqu’à l’impression (docs/engine/29) |
| Caméra de surveillance (rouge) | ✅ | `security-camera` (v29) | P2 | Lot 25 : tête orientable sur support, cône dessiné, balayage et suivi ; le robot l’évite ou la coupe (docs/engine/29) |
| Haut-parleur | ✅ | `speaker` (v30) | P3 | Lot 26 : pavillon, enceinte murale, haut-parleur de plafond, interphone ; annonce sous-titrée, mélodie écrite, carnet (docs/engine/30) |

## 6. Documents, affichage et indices

| Asset | État | Mécanique | Priorité | Notes |
|---|---|---|---|---|
| Affiches, tableaux, photos, plans, documents | ✅ | marquages | P1 | 12 œuvres procédurales |
| Tableau blanc, tableau de liège, horloge | ✅ | décor | P1 | Contenu du tableau blanc éditable (🟡) |
| Post-it, ticket, carte d’accès (objets saisissables) | 🟡 | objet | P1 | Carte d’accès `access-card` (lot 22) ; post-it et ticket saisissables à faire |
| Livre / classeur ouvrable (pages) | ⬜ | document paginé à créer | P2 | |
| Carte du complexe (plan d’évacuation) | 🟡 | œuvre « carte » | P2 | Version générée depuis la campagne |
| Écran d’information mural | ⬜ | console sans visage | P2 | |
| Œuvres supplémentaires : schéma électrique, partition, constellation, tableau périodique | ⬜ | marquages | P2 | Supports d’énigmes de déduction |

## 7. Mobilier et décor par type de pièce

| Pièce | Existant | À créer | Priorité |
|---|---|---|---|
| Bureau | bureau à caisson, fauteuil, imprimante, classeur, fontaine, portemanteau, tableau de liège, corbeille, plante, lampe de bureau, écran | cloison de box (open space), photocopieur, armoire basse à rideau | P2 |
| Salle de pause | plan de travail avec évier, réfrigérateur, micro-ondes, machine à café, distributeur, table, chaise | tasses et vaisselle (saisissables), boîte à pizza, bouilloire | P3 |
| Salon / accueil | canapé, fauteuil, table basse, tapis, meuble télé, bibliothèque | lampe à poser, coussins, aquarium, horloge comtoise | P3 |
| Réserve / entrepôt | rayonnage lourd, pile de cartons, carton, palette, fût, caisse | transpalette, chariot, étiquettes de casier | P2 |
| Laboratoire | paillasse, microscope, portoir à béchers, table optique, armoire | hotte, centrifugeuse, coffre de prélèvements, tableau périodique | P2 |
| Atelier | établi, perceuse à colonne, générateur, citerne, convoyeur, caisse à outils, touret | étau, scie, compresseur, outils muraux | P3 |
| Salle serveur | baie serveur, chemin de câbles | onduleur, faux plancher (dalles amovibles, cachette) | P2 |
| Sanitaires / technique | — | lavabo, miroir mural (réflexion), chaudière, compteur | P3 |

## 8. Personnages et traces

| Asset | État | Mécanique | Priorité | Notes |
|---|---|---|---|---|
| Robots antérieurs (épaves, modèles R‑00) | ⬜ | objets, indices | P2 | Lore : prédécesseurs |
| Silhouettes de chercheurs (photos, blouse sur portemanteau) | 🟡 | décor | P3 | Pas de personnage animé dans le MVP |
| Traces au sol (chenilles, empreintes) | ⬜ | marquages révélés | P2 | Indices « sous la lampe » |

## 9. Contenus de données (pas de géométrie)

| Contenu | État | Priorité |
|---|---|---|
| Visages de la console (42 paramétriques) | ✅ | P1 |
| Matériaux procéduraux (16) | ✅ | P1 |
| Symboles de marquage (10) | ✅ ; ajouter chiffres stylisés, flèches courbes, glyphes du lore | P2 |
| Œuvres procédurales (12) | ✅ ; voir § 6 | P2 |
| Sons (pas, moteur, interface, console) | ⬜ | P2 |
| Icônes d’inventaire (vignettes du kit) | 🟡 (vignettes du catalogue réutilisables) | P2 |

## Ordre conseillé

1. P1 sans nouveau mécanisme : lampe UV murale, cadenas à molettes, post-it et carte d’accès saisissables, digicode, porte basse pour robot.
2. Mécanismes P1 puis leurs assets : conteneur (tiroir, armoire), porte battante.
3. P2 par salle de la campagne : optique (lentille, écran), mécanique (balance, cryptex), informatique (caméra de surveillance, écran mural).
4. P3 décor, avec un contrôle des appels de rendu (fusion statique) et du budget de triangles.
