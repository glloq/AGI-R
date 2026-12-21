# 0206 — Meubles paramétriques : des formes, une garniture qui suit leurs réglages

Décision du 21 décembre 2026 (docs/134, lot MEUBLES-1, demande de greg).

Un meuble réglable (d'abord l'étagère, `shelving`) est une forme de la bibliothèque paramétrique, comme la plateforme (ADR 0144) : ses réglages sont dans `entity.form.params`, sans aucun champ de schéma ajouté ni aucune migration. Son constructeur est un générateur pur (`geometry/shelving.ts`) que le jeu charge à la demande avec les autres formes ; l'audit d'imports l'ajoute à la liste des générateurs permis au Player.

Sa garniture est un habillage (`dressed-prefabs.ts`) dont la base est `form:<forme>`. Ses objets sont calculés à partir de la taille et des paramètres. Le Lab la refait quand un réglage est lâché, et la reconnaît d'après les objets posés, comme pour les meubles du kit. Le moteur ne connaît ni la garniture ni le lien entre les deux : il voit un bloc solide et des objets de décor.

Écarté : une variante du kit par taille ou par nombre de tablettes (des dizaines de modèles), et un nouveau mécanisme « meuble » (logique cachée).
