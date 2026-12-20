# 0200 — Meshs : formes posées au clic et réglées dans une fenêtre sur la vue

Décision du 20 décembre 2026 (docs/128, lot MESHS-6, demande de greg).

Un clic sur une forme de la Bibliothèque la pose aussitôt dans l'asset et ouvre ses réglages dans
une fenêtre flottante au-dessus de la vue 3D (`createFloatingWindow`, déjà utilisée par Animer).
Chaque réglage refait le maillage du nœud (`MeshEditorModel.reshape`, clé de fusion par fenêtre),
couleur et matière de la forme gardées, base au même niveau. « Valider » ferme, « Annuler » retire.
La Bibliothèque montre des vignettes dessinées par le moteur de vignettes du catalogue
(`rendering/thumbnails.ts`), étendu aux formes (`shape:<id>`), avec le même cache par build.

Écarté : garder le panneau de paramètres dans la liste (il fallait régler à l'aveugle avant de
voir) ; un aperçu fantôme hors de l'asset (deux chemins de rendu, et la forme n'existe pas tant
qu'on ne valide pas : les mesures de l'inspecteur seraient fausses) ; un nœud « paramétrique »
gardé dans le schéma des assets (montée de schéma pour un gain faible : la forme reste modifiable en
Modélisation).

Revenir en arrière : `primitiveItem` reprend son panneau (historique, PR de MESHS-6) ; `reshape`
et `shape-window.ts` peuvent rester sans appelant.
