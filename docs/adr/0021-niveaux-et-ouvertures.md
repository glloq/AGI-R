# ADR 0021 — Niveaux, pièces composées et ouvertures typées dans le plan d’étage

Date : 2026-12-01. Statut : proposé. Prolonge l’[ADR 0019](0019-plan-d-etage.md). Conception détaillée : [docs/23](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/23-plan-etage-et-niveaux.md).

## Contexte

Le plan d’étage v1 ne connaît qu’un niveau, des pièces rectangulaires et un seul type d’ouverture. L’arborescence ne montre pas les pièces. On veut des pièces de toutes formes et tailles, plusieurs niveaux, des portes et des ouvertures de plusieurs types, une édition 2D simple et une arborescence organisée par niveau et par pièce.

## Décision proposée

1. **Plan v2 avec migration explicite** depuis v1. Il contient des niveaux (altitude, hauteur), des pièces faites d’une union de rectangles et rattachées à un niveau, des ouvertures typées (passage, porte, porte coulissante, sortie, arche, passage bas, baie), des surcharges de mur et des liaisons verticales (escalier, rampe, ascenseur, trappe).
2. **Formes orthogonales seulement** tant que les collisions orientées (S6) ne sont pas livrées : le moteur collisionne des boîtes alignées sur les axes.
3. **Les entités générées savent d’où elles viennent** : `structure`, `planRoom`, `planLevel` et `planItem`. L’arborescence est calculée par une fonction pure (Plan → Niveau → Pièce → contenu, plus « Murs partagés »).
4. **Les réglages survivent à la reconstruction** :
   - un mécanisme généré (porte, sortie, ascenseur) garde ses réglages et ses liaisons de signaux, retrouvés par id ;
   - un objet dont le support disparaît est libéré (déjà fait).
5. **Plusieurs niveaux dans un seul document** tant que le budget le permet (110 éléments de structure sur 150 entités). Au-delà, le bâtiment se sépare en salles reliées par des sorties et des routes de campagne.
6. **Une seule fenêtre « Plan »**, ouverte par le bouton de l’en-tête, pour créer et modifier. Elle remplacera à terme l’ancien outil 2D séparé.

## Conséquences

- Le schéma de salle accueille des champs facultatifs de plus, avec la migration de v1 vers v2.
- La génération reste pure et testée, et le budget est contrôlé par niveau.
- Les lots PL-1 à PL-8 sont décrits dans docs/23. Chaque lot se termine par des tests de génération, des e2e d’édition et, pour PL-5 et PL-6, une mesure de performance.
- Ce qui attend le moteur : murs en biais (S6) et verre (baies et murs vitrés).
