# ADR 0076 — Ombres de contact à l'empreinte de l'objet

Date : 2026-12-04. Statut : accepté, **implémenté et testé, non qualifié matériel**. Complète l'[ADR 0009](0009-lumiere-economique.md) (ombres de contact) et la ligne « Ombres de contact » de l'[audit 38](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/38-audit-eclairage-ombres.md).

## Contexte

Le concepteur a signalé des zones qui restent éclairées à la base de certains objets. Constat en image (scènes `kit`, `demo`, `lampe`, rendu logiciel) :

- l'ombre de contact était **un dégradé radial étiré sur la boîte de l'objet**. Au bord de l'empreinte il ne restait presque rien, et rien du tout aux coins : un meuble long, une caisse ou le pied d'un mur paraissaient posés sur un sol éclairé ;
- **un objet non solide n'avait aucune ombre** (cône, petits mécanismes posés au sol), ni de contact ni portée ;
- en jeu, **un objet tourné d'un angle libre ou portant un mécanisme fixe** (terminal, socle, lampadaire) n'en avait pas non plus : seuls les décors sans mécanisme et sans angle étaient retenus ;
- la tache ignorait l'angle libre et la forme du modèle (pieds, base ronde).

Les ombres portées des cartes d'ombre (soleil, lampe ponctuelle, lampe du robot) ont été contrôlées dans `kit` et `lampe` : pas de fuite au pied des objets. Le coin éclairé le long d'une face rasante sous une lampe ponctuelle est géométriquement exact. Les biais ne sont pas modifiés.

## Décision

1. **L'ombre est calculée par pixel à partir de l'empreinte** (`src/rendering/contact-shadows.ts`) : distance signée à un rectangle arrondi, noirceur pleine au bord de l'empreinte, qui décroît au carré sur la largeur de la pénombre. Une longueur et deux bornes par pixel, sans texture. La pénombre a la même largeur tout autour de l'objet, quelles que soient ses proportions. Toujours un seul maillage et un seul appel pour la salle, un petit maillage par objet mobile, même programme.
2. **L'empreinte vient du modèle** (`src/rendering/kit/footprint.ts`) : pour un modèle du kit, les volumes convexes dont le bas touche le sol donnent chacun un rectangle (pieds de table, joues d'un touret, colliers d'un tuyau) ; une base hexagonale ou octogonale donne une empreinte ronde. Les parties qui se touchent sont réunies, huit au plus. Calcul pur, gardé par modèle et par taille. Un modèle qui pose sur moins de 60 % de sa boîte reçoit en plus une ombre légère sous toute la boîte (dessous d'un plateau). Les `colliders` d'une entité passent avant ; un bloc, une surface peinte, un modèle importé ou un objet couché gardent leur boîte.
3. **Quart de tour et angle libre tournent l'ombre** avec l'objet. Chaque partie cherche son propre appui : un pied dans le vide n'a pas d'ombre.
4. **Tout objet posé a une ombre, solide ou non** ; seuls les marquages et les zones n'en ont jamais.
5. **En jeu, la règle devient « reste en place »** (`staysPut`) : tout sauf ce qui est porté, poussé, mobile, articulé, imprimé, en coulisses ou animé. Un mécanisme fixe et un décor tourné gardent donc leur ombre.
6. **Les objets mobiles gardent une ombre simple** (leur boîte), qui les suit et s'efface en montant, comme avant.
7. L'ombre du robot (tache sous le châssis et ombre étirée) ne change pas.
8. **Un objet non solide posé projette une ombre portée** (ajout du même jour, après retour du concepteur : « encore quelques problèmes d'ombre projetée à la base de l'asset sur le sol »). La règle était `castShadow ?? solid` : un terminal, un bouton sur son socle ou un cône n'avaient aucune ombre dans les cartes d'ombre, à côté de voisins solides qui en avaient une. Elle devient `castShadow ?? (solid || posé)` (`src/rendering/casts-shadow.ts`). « Posé » se lit dans la salle, comme pour l'ombre de contact (`standingDecor`) ; la vue le dit une fois par salle et à chaque édition. Restent sans ombre : les lampes (le boîtier masquerait sa propre ampoule), les marquages, les zones, et tout ce qui est accroché à un mur ou au plafond sans être solide. Le choix explicite de l'auteur (`castShadow`) passe toujours avant. Les vignettes et l'export GLB gardent l'ancienne règle.

## Conséquences

- Mesure (Chromium SwiftShader, 1280 × 720, médiane de 5 séries de 40 images, coût = image avec ombres de contact moins image sans) : `kit` 3,5 ms → 2,3 ms (21 → 82 ombres), `demo` 2,7 → 1,8 ms (37 → 49), `showcase` 2,9 → 0,4 ms (24 → 34). Plus d'ombres, moins de pixels couverts et plus de lecture de texture. Non mesuré sur matériel.
- Chargement : lecture des empreintes des 507 modèles du catalogue en 183 ms sous Node (0,36 ms par modèle distinct), une fois par modèle et par taille.
- Aucun indice n'est concerné : l'ombre de contact ne fait qu'assombrir, n'écrit pas la profondeur, et la logique ne la lit pas.
- Le schéma des salles ne change pas ; `lighting.contact: false` coupe toujours tout.
- Ombres portées des objets posés (§ 8), même protocole : image courante inchangée (`kit` 34,5 → 35,7 ms, `showcase` 43,3 → 43,5 ms, dans le bruit). Redessin de la carte d'ombre du soleil, qui n'a lieu que quand un objet bouge : `kit` 2,7 → 4,9 ms (11 → 28 maillages, 2 444 → 3 888 triangles, pire cas : la galerie est faite de petits mécanismes), `showcase` 2,3 → 1,7 ms (19 → 24 maillages, écart dans le bruit).
- **Parité logique / image.** La logique de lumière ne compte que les solides (`src/runtime/optics/elements.ts`). L'ombre d'un objet non solide est donc visuelle seulement, comme l'était déjà celle d'une porte : un capteur placé dans cette ombre reste éclairé pour la logique. Un auteur qui s'en sert comme indice doit rendre l'objet solide.
- **Limites.** Un modèle importé garde l'empreinte de sa boîte. En édition, « posé » est relu pour l'objet modifié, pas pour ceux qu'il portait. Le bord des ombres portées reste en dents de scie de près (texels d'environ 1 cm lus une fois, ADR 0046) : non traité ici, le réglage « ombres douces » du niveau l'adoucit. Les noirceurs ont été réglées sur des captures en rendu logiciel, pas sur écran réel.
