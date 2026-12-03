# 04 — Audits CPU, GPU, mémoire, chargement, shaders et éclairage

Synthèse chiffrée ; le détail par fichier est dans [01](01-audit-structurel.md) (qui s'exécute quand), [06](06-audit-geometrie.md), [07](07-audit-optique.md), [08](08-audit-mecanismes-physique.md), [10](10-audit-interfaces.md), et dans docs/32 (chargement) et docs/38 (éclairage). Chiffres : [00](00-reference-initiale.md) et [11](11-benchmarks.md), conteneur en rendu logiciel, **non qualifiants**.

## 1. Où part le temps d'une image

| Poste | Mesure | Part d'une image à 20 img/s (50 ms) |
|---|---|---:|
| Simulation, par tick (1,5 tick par image) | 4 à 44 µs | < 0,2 % |
| Requêtes de la session par image (cibles, visibilité, positions) | 10 à 54 µs | 0,1 % |
| Travail JavaScript total d'une image (mise en scène, Three.js, diagnostics) | 1,0 à 1,7 ms | 2 à 3 % |
| Remplissage des pixels (rendu logiciel) | le reste : 50 à 160 ms selon le profil | > 95 % |

Conséquence pour tout le chantier : **les optimisations qui comptent agissent sur les pixels** (nombre de lumières par pixel, lectures d'ombre, résolution, passes), puis sur le chargement (shaders). Celles qui visent les triangles, les appels de rendu ou la logique n'ont pas d'effet mesurable aux tailles actuelles ; elles sont classées « à ne pas faire maintenant » dans [03 § 8](03-techniques-historiques.md).

## 2. CPU

| Constat | Mesure | Décision |
|---|---|---|
| Capteurs de lumière, marquages cachés, matrices et lecteur photo réévalués à chaque tick | 9 → 53 µs par tick projecteur allumé (`photo-masques`, `lentilles`) | Non traité : 0,13 % du tick ; une invalidation incomplète casserait le rejeu. À reprendre seulement si une salle dépasse 1 ms par tick. |
| Parcours linéaires dans `World` (entité par identifiant, prises, liens) | sous le bruit | **Fait (L10)** : index, états identiques, allocations −10 %. |
| 23 attributs de diagnostic recalculés par passe dans la session, 10 écrits par image dans la vue | NON MESURÉ isolément (inclus dans les 1,0–1,7 ms) | Vue : **fait (L02)**, écriture seulement sur changement. Session : non traité. |
| `scene.getObjectByName` par optique et par image (`view.ts`) | NON MESURÉ | Non traité : à marquer à la création de l'objet (P7 de docs/32). |
| Sauvegarde du Player : instantané de toutes les salles + `JSON.stringify` toutes les 500 ms | NON MESURÉ | Non traité ; candidat simple (sauver sur changement de révision). |

## 3. GPU

| Constat | Mesure | Décision |
|---|---|---|
| Cinq lectures de carte d'ombre par pixel et par lumière à ombre | +32 à +48 % d'images en Normal une fois ramené à une lecture | **Fait (L06)**. |
| Résolution fixe quelle que soit la machine | +8 à +25 % en Normal, +60 à +86 % en Qualité avec la résolution adaptative | **Fait (L14)**, option du joueur. |
| Lumières sans effet sur un pixel (éteintes, hors de portée, hors du cône) calculées au coût plein | Saut dans le shader essayé en passes alternées : +13 % sur B02 Normal, −10 % sur B06 Qualité, le reste dans le bruit (13 %) | **Écarté sur mesure** ([ADR 0049](../adr/0049-lumieres-sans-effet-mesure.md)) ; à remesurer sur matériel (B3 de docs/38). |
| Reflets d'environnement | 5,7 contre 13,7 img/s dans la même salle (mesure antérieure, docs/32) | Déjà réservés au profil Qualité. |
| Passes hors écran | 0 en Éco ; 0,2 à 6,3 par seconde en Normal ; 4 à 7,5 en Qualité | Les cartes d'ombre sont déjà en cache et invalidées par lumière ; rien à ajouter. |
| Triangles et appels | ≤ 5 900 triangles, ≤ 80 appels (budgets Normal : 75 000 et 100) | Aucun travail justifié ; voir [06](06-audit-geometrie.md). |

## 4. Mémoire

| Mesure | Valeur | Budget |
|---|---:|---:|
| Textures résidentes estimées, Éco | 3 à 17 Mio | < 128 Mio |
| Textures résidentes estimées, Normal et Qualité | 15 à 31 Mio | < 128 Mio |
| Tas JavaScript en fin de passe | 14 à 20 Mio | — |
| Tampons de géométrie par scène | ≤ 0,6 Mo | — |
| Mémoire graphique réelle | NON MESURÉ | — |
| Fuite sur 50 allers-retours (Lab, Démo ↔ Hauteurs) | **Mesuré** ([11 § 6](11-benchmarks.md)) : +4 tampons par aller-retour, **corrigé** ; après correction tampons, textures, programmes, cibles et tableaux de sommets plats | 0 croissance |

La mémoire est un ordre de grandeur sous les budgets. La compression de textures (KTX2) et de géométrie (Meshopt, quantification) n'apporterait rien de mesurable et coûterait un décodeur dans le paquet : **écartées** tant que les textures restent sous 64 Mio.

Point ouvert relevé par l'audit structurel : le Player construit la session de la salle suivante avant de libérer la précédente ; pendant ce court recouvrement deux jeux de ressources coexistent ([01 § 6](01-audit-structurel.md)). Le contrat des ressources ([14](14-contrat-ressources.md)) le traite.

## 5. Chargement et shaders

| Mesure | Éco | Normal | Qualité |
|---|---:|---:|---:|
| Programmes liés, une salle (B01–B04) | 17 à 21 | 17 à 21 | 20 à 24 |
| Programmes liés, cinq salles enchaînées (B05) | 38 | 38 | 38 |
| Programmes liés, salle mixte (B06) | 59 | 23 | 23 |
| Plus longue tâche | 0,44 à 0,60 s | 0,48 à 0,73 s | 1,77 à 1,84 s |

- Le préchauffage progressif (ADR 0035), le rendu partagé de la visite (ADR 0036) et le plan selon les besoins du niveau (ADR 0037) sont en place et tiennent : cinq salles ne lient que 38 programmes.
- B06 en Éco liait 59 programmes contre 23 dans les deux autres profils : **anomalie instruite, levée** ([11 § 7](11-benchmarks.md)). Le préchauffage compile un matériau par image peinte ; le protocole court lisait le compteur avant sa fin, et l'Éco, le plus rapide, était le plus avancé. Recensés jusqu'à la fin du préchauffage, les totaux sont proches (83 / 84 / 90). Le recensement a en revanche montré 28 liaisons inutiles par salle (matériaux sans éclairage rejoués pour chaque jeu de lumières) : **corrigé**, 55 / 56 / 62 programmes, préchauffage terminé 1,5 s plus tôt en rendu logiciel.
- La tâche de 1,8 s du profil Qualité : **instruite** ([11 § 8](11-benchmarks.md)). C'est bien l'environnement de reflets, mais du côté de la carte : la page attend 1,4 s que le processus graphique l'ait filtré, alors que l'émission des commandes ne prend que 33 à 110 ms de JavaScript (une première lecture de ce seul chiffre avait fait écarter l'hypothèse, à tort). Il était reconstruit à chaque salle et jamais vraiment libéré : **corrigé**, une construction par visite ([ADR 0051](../adr/0051-environnement-de-reflets-par-visite.md)).
- Le changement de filtrage d'ombre ne lie aucun programme ; le changement de profil en lie, une fois, sur action explicite.

## 6. Éclairage et ombres

L'audit complet est docs/38 ; les décisions du concepteur sont dans l'ADR 0045. État après ce chantier :

| Lot de docs/38 | Contenu | État |
|---|---|---|
| LO-1 (A1) | Ombres à une lecture | **Implémenté et testé**, non qualifié matériel |
| C4 (ADR 0045 § 2) | Ombre de la lampe du robot dans le noir, tous profils | **Implémenté et testé**, coût en Éco NON MESURÉ |
| ADR 0045 § 1 | Pire cas avec les trois projections vérifié par niveau | **Implémenté et testé** (compilateur de niveau, 78 salles dans le contrat) |
| LO-2 (B2) | Alignement de la logique et de l'image, test de parité d'éclairage | Documenté uniquement |
| B3 (LO-9) | Saut des lumières sans effet dans le shader | **Essayé, écarté sur mesure** (ADR 0049) |
| LO-3 (D2) | Langage lumineux réglable par niveau | Documenté uniquement |
| LO-8 (B5, B6) | Lumières fixes | **Fait le 2026-12-03 sous une autre forme** : lampes sans ombre calculées au sommet ([22](22-lampes-fixes-au-sommet.md)) ; gain par pixel à mesurer sur matériel |

Hybride statique / variable / dynamique : aujourd'hui toutes les lampes de salle sont dynamiques, plafonnées par le budget du profil ; le classement « fixe » déduit par le moteur (ADR 0045 § 4) n'est pas implémenté. Le compilateur de niveau porte déjà les données nécessaires pour le faire (lampes, demandes d'ombre, corps mobiles) ; il ne le fait pas encore.
