# 61 — Formes paramétriques dans Construire (lot FP-1)

Date : 2026-12-09. Demande du concepteur (2026-12-08) : « une interface simple et intuitive pour la gestion des assets paramétriques ». Choix du 2026-12-09 : **formes réglables à tout moment** (plutôt que réglées avant la pose, ou que des cotes nommées du kit). Décision technique : [ADR 0144](adr/0144-formes-parametriques-dans-la-salle.md).

## 1. Ce que l'auteur voit

- **Catalogue › Objets › Formes** : trois sections, avec les 25 formes de la bibliothèque de Meshs (docs/53 § 7.1).
  - Volumes simples (13) : cube, plan, cylindre, cône, tronc de cône, prisme, pyramide, sphère, icosphère, tube, anneau, tore, forme polygonale.
  - Profilés et poutres (7) : U, L, T, poutres I et H, tube carré, rampe.
  - Pièces mécaniques (5) : engrenage, roue, molette, poulie, axe.
  - Chaque vignette est la forme construite. On glisse la forme dans la vue, ou on clique pour la poser au centre, comme pour le kit.
- **Inspecteur › Forme : <nom>**, en haut, sous le nom :
  - un curseur et un champ par paramètre (cm ou nombre). Un geste de curseur fait un seul pas d'annulation ;
  - l'orientation (axe vertical, gauche-droite, avant-arrière) ;
  - la couleur ;
  - « Retirer l'étirement » quand la boîte a été étirée (gizmo ou « Place et taille »).
- La boîte suit les cotes de la forme et reste posée sur ce qui la porte. Un étirement fait par l'auteur est gardé quand un paramètre change. « Ouvrir dans Meshs » est caché pour une forme.

## 2. Dans le moteur

- Donnée : `entities[].form = { shape, axis?, params }` (schéma v74). Les collisions restent la boîte de l'objet, comme pour un objet du kit sans « Plateau et pieds ».
- Rendu : un mesh par forme. Les objets de même forme, mêmes cotes et même couleur partagent la géométrie. Le module des formes est chargé à la demande, seulement si la salle en montre une. Avant son arrivée, et dans une version qui ne connaît pas la forme, la boîte grise du kit la remplace.
- Coût : +0,1 ko gz au premier chargement du jeu (411,9 / 412 ko).

## 3. Pas encore fait

- Ouvrir une forme dans Meshs pour la retoucher (copie éditable publiée comme modèle).
- Collisions qui suivent la forme : tube creux traversable, rampe praticable. Aujourd'hui, la rampe de « Volumes et sols » reste l'objet à utiliser pour monter.
- Matériaux texturés sur une forme.
- Formes à pièces mobiles : engrenage qui tourne avec un signal, comme le mécanisme « Engrenage ».

## 4. Questions de retour

1. Les formes sont-elles bien à leur place dans « Objets › Formes », ou les voulez-vous aussi dans « Construction » ?
2. Faut-il des collisions qui suivent la forme, par exemple un tube creux où R-01 peut passer, quitte à coûter un peu plus ?
3. Un étirement de l'auteur est gardé quand un paramètre change. Préférez-vous que la boîte reprenne toujours les cotes exactes ?
4. Le prochain pas logique est de faire tourner un engrenage ou une roue avec un signal. Est-ce une priorité ?
