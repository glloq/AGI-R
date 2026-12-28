# Guide de création des énigmes optiques et photographiques

Pour les auteurs de salles (Studio, JSON). Les décisions techniques sont dans [docs/27](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/27-moteur-optique-faisabilite.md) et les ADR 0026 à 0032. Tout se règle par les données (schéma de salle v11), sans code.

## 1. Les deux familles de lumière

| | Laser (mécanisme `projector`, « Émetteur de rayon ») | Photo projetée (projecteur du robot, projecteur à disquette) |
|---|---|---|
| Forme | Un rayon fin et son enveloppe : largeur, divergence, concentration | Une image : projecteur sténopé de rapport 0,6 à 2,5 |
| Vu par | `receiver`, avec un spectre et un seuil de concentration | `photo-reader` (code), `light-sensor` avec `projector: true` (et `spectrum`), `photo-matrix` |
| Branches | 8 au plus par source : séparateurs, couleurs d'un prisme | 3 projections au plus **par salle**, toutes sources confondues : l'image directe de chaque source, puis leurs images en miroir |

Ces limites sont **identiques dans tous les profils graphiques**. Une énigme résolue en Qualité l'est aussi en Économique.

## 2. Composants

| Mécanisme | Réglages | Effet |
|---|---|---|
| `mirror` | `axis` ; `curvature` (+ concave, − convexe, 0 plan) ; `reflectance` ; `gimbal` (entrée `tilt`) | Réflexion ; foyer à R/2 ; deux axes avec le cardan |
| `lens` | `axis`, `focal` (+ convergente, − divergente), `form` sphérique ou cylindrique, `power`, `transmission` | Concentre ou disperse un laser. Donne une image de la photo, renversée au-delà d'une image réelle, ou étirée sur un seul axe |
| `optical-filter` | `spectrum` ou `rgb` (neutre, couleur libre), `controlled` | Colore le laser et la partie de la photo qui le traverse |
| `aperture` | `axis`, `diameter`, `shape` ; entrée angulaire = ouverture | Diaphragme ou masque à une ouverture |
| `splitter` | `axis`, `reflect` | Deux branches qui se partagent la lumière |
| `prism` | `axis`, `deviation`, `dispersion` | Dévie. Sépare les couleurs d'un laser (jamais d'une photo) |
| `receiver` | `spectrum`, `threshold` (concentration de 0 à 16) | Détecteur laser |
| `light-sensor` | `projector`, `spectrum`, `robotLamp` | Capteur de lumière, aussi pour la photo projetée |
| `photo-matrix` | `facing`, `columns` × `rows` (2 à 5), `pattern` (`1`, `0`, `?`) | Reconnaît un motif de lumière |
| `photo-projector` | `radians`, `elevation`, `throwRatio`, `controlled` (entrée `in`) | Projecteur à disquette, fixe : projette la photo de la disquette glissée dans sa fente [E]. Sortie : « projette ». Deux au plus par salle |
| Disquette `photo` | `photo` (image d'auteur et code), `writeProtected` | Une photo par disquette, projetable par le robot tant qu'elle est portée, ou par un projecteur à disquette tant qu'elle est dans sa fente |
| Champ `mount` | L'identifiant d'une coulisse | L'optique suit le chariot sur son rail (banc optique) |

L'orientation optique vient de `axis` et des **positions** de la pièce pour le cran reçu (schéma v16, [docs/35](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/35-signaux-crans-et-nombres.md)), pas de la boîte de collision. Pour fixer un angle sans commande, donnez à la pièce des positions (par exemple `{ start: 45, step: 0 }`) : sans liaison, elle se tient à sa position du cran 1. Pour qu'elle suive exactement les crans d'un levier, « Suivre les crans du levier » dans l'inspecteur reprend l'angle de chaque cran.

## 3. Règles de conception

1. **Pas de précision excessive.** Préférez les crans (manivelle, levier) aux réglages libres. Prévoyez des miroirs larges, des capteurs d'une certaine surface et des seuils qui tolèrent plusieurs crans. Les scènes du Lab restent résolubles avec quelques degrés d'erreur de visée.
2. **Le calage automatique ne résout pas une énigme d'optique.** Il ne joue qu'en tir direct, sauf si l'écran déclare `match.through`.
3. **Une validation lisible.** La logique ne lit jamais les pixels capturés. Une matrice lit le **contenu d'auteur** (images de la bibliothèque) ; une lumière de contenu inconnu compte comme claire. Ce que le joueur voit et ce que la logique décide viennent du même calcul.
4. **Pas de blocage par écrasement.** Chaque emplacement photo garde la photo précédente pour une annulation. Protégez en écriture les disquettes indispensables.
5. **Durée, hystérésis, mémorisation** : composez `signal-timer`, `latch` et `tick-delay` derrière le capteur. Les durées sont comptées en ticks de 30 Hz, jamais en images.
6. **Concentration.** Un laser part avec une concentration de 1. Une lentille de focale f le concentre jusqu'à 16 à son foyer. Un seuil de 8 laisse une marge d'environ ± f/3 autour du foyer.
7. **Projecteur à disquette.** Posez-le en face de son écran : il n'a ni calage automatique ni correction de trapèze, et le centre de son image doit tomber sur le lecteur photo. Comptez les projections de la salle : trois au plus, l'image directe de chaque source d'abord (robot, puis projecteurs par identifiant). Une énigme qui demande l'image en miroir d'un projecteur fixe ne doit pas dépendre de ce que le robot projette au même moment. Le robot ne masque pas le faisceau. Un projecteur allumé coûte un spot à ombre en continu ([docs/engine/20 § 7](engine/20-projecteur-a-disquette.md)) : coupez-le par son entrée (`controlled`) quand l'énigme le permet.

## 4. Diagnostiquer dans le Lab

La couche « Optique » (`session.setDebug({ optics: true })`) dessine ce qui suit. Depuis le 2026-12-02, le Lab n’a plus de commande pour l’activer (panneau Tests retiré, [ADR 0039](adr/0039-editeur-barre-de-reglages-et-outils.md)) : le moteur la garde, et les attributs du canvas ci-dessous restent lisibles. Elle dessine :
- le cône de chaque projection ;
- l'axe de chaque élément ;
- les foyers ;
- la raison de fin de chaque rayon : *reçu*, *occulté par…*, *trop peu concentré (× n)*, *couleur incorrecte*, *trop de réflexions*.

Le canvas expose aussi :
- `data-projections` : les chemins dessinés ;
- `data-projection-snap` : le calage ;
- `data-photo-images` et `data-photo-code` : le contenu logique de la dernière photo.

## 5. Scènes de référence

| Salle du Lab | Scènes |
|---|---|
| Photo : supports et projections | `photo-floppy`, `photo-recursive`, `photo-projector` |
| Photo : miroirs | `photo-mirror`, `photo-double-mirror`, `optical-combination` |
| Photo : filtres, diaphragme et matrice | `photo-filter`, `photo-mask`, `photo-matrix` |
| Optique : lentilles | `lens-convergent`, `lens-divergent`, `lens-cylinder` |
| Optique : miroirs courbes et combinaisons | `mirror-concave`, `mirror-convex`, `lens-combination` |
| Optique : séparateur, prisme et banc | `beam-splitter`, `optical-prism`, `optical-bench` |

La persistance (`photo-persistence`) se vérifie dans la campagne : la disquette photo de l'atelier garde sa photo après un rechargement du navigateur.
