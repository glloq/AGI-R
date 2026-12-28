# Lab · catalogue de la borne

Branche codex/arc-lab-generation, basée sur #400 (290b5f7f). Le changement du sélecteur modifiait seulement un avertissement. Sur une borne neuve, sélectionner G0 laissait visibles les huit jeux G1. Une ancienne borne gardait les 18 titres. Les deux parcours Chromium confirmaient que la validation enregistrait ensuite le bon catalogue.

1. Dans Construire, Outils, Mini-jeux, ajouter une borne. Sélectionner les générations successives. Avant confirmation, vérifier les listes nommées, la difficulté et l’aperçu correspondant à la proposition. Les nombres attendus de G0 à G3 sont 5, 8, 9 et 2.
2. Sur une borne historique, sélectionner G2 puis Annuler. Les 18 anciens jeux restent accessibles. Choisir G0, puis G3, Expert et Microcode. Appliquer, exporter la salle puis rouvrir le JSON. Vérifier titre personnalisé, niveau, graine et Jouer ici.
3. Vérifier annulation et rétablissement de la conversion par l’historique. Aucun changement des archives. Le maillage relève du lot suivant.

[Captures Chromium avant et après](https://github.com/glloq/AGI-R/tree/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/assets/arc-lab-generation). Les captures précèdent la dernière retouche du libellé du sélecteur. Les deux parcours passent localement avec délais étendus, via le build Studio de Vite. Tests de référence dans mini-jeux-fiche.spec.ts, filtres ARC-01 et ARC-Lab. Vérifier les délais normaux et le budget dans le workflow push. Pas de mesure sur PC ancien.
