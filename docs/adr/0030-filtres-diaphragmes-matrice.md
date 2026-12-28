# ADR 0030 — Filtres sur la photo, diaphragmes, matrice photosensible

Date : 2026-12-01. Statut : accepté. Lot O4 de [docs/27](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/27-moteur-optique-faisabilite.md).

## Décision

1. **Filtre.** `optical-filter.rgb` (v11) donne la transmission de chaque canal entre 0 et 1, en remplacement du spectre nommé. Il couvre les filtres neutres et les couleurs personnalisées.
   - Pour la photo, un filtre est un élément traversé : même repère, image découpée au contour de sa vitre, teinte multipliée (`tint`).
   - Le maillage du filtre rejoint le calque optique : il arrête la lumière directe et laisse passer l'image filtrée.
   - Un filtre partiel colore seulement la partie de l'image qui le traverse ; le reste continue tout droit.
   - Pour un laser, la concentration est pondérée par le canal le plus fort.
2. **Diaphragme et masque** (mécanisme `aperture`, v11) : une plaque opaque percée d'une ouverture ronde ou carrée.
   - Avec une entrée angulaire liée, l'ouverture vaut toute la plaque à π/2 et un dixième à 0.
   - Rendu : **aucun spot de plus**. Le maillage percé (asset `optical-diaphragm`) découpe déjà la lumière par sa carte d'ombre.
   - Logique : la lumière et le rayon central sont arrêtés hors de l'ouverture (`apertureBlock`).
   - Laser : le faisceau est rogné à l'ouverture et l'intensité suit la surface conservée.
3. **Capteur coloré.** `light-sensor.spectrum` (v11) exige la couleur de la lumière projetée, après les filtres. Le contenu photo est supposé blanc.
4. **Matrice photosensible** (`photo-matrix`, v11) : colonnes × lignes, de 2 à 5, et un motif `1`, `0` ou `?` contenant au moins un `1`.
   - Une cellule est éclairée quand une projection atteint son centre **et** que la photo y est claire.
   - La clarté est lue dans le **contenu d'auteur** de la photo : les images de la bibliothèque, régénérées depuis leur recette (`photo-content.ts`), en tenant compte des miroirs du joueur.
   - Une lumière de contenu inconnu compte comme claire.
   - Jamais de pixels capturés : la décision ne dépend ni du profil, ni du GPU, ni de l'exposition.
   - Durée, hystérésis et mémorisation se composent avec `signal-timer`, `latch` et `tick-delay`.

## Conséquences

- **Écran translucide non réalisé.** Il faudrait éclairer la face arrière des matériaux marqués, par un correctif de shader en plus. C'est reporté.
- Un masque perforé selon une image n'est pas pris en charge : il y a une seule ouverture par plaque.
- Une photo dont le contenu n'est pas une image d'auteur (texture importée, scène quelconque) n'a pas de motif logique. Elle éclaire seulement.
