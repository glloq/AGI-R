# Lab · inspecteur des bornes

Branche codex/arc-inspecteur sur #410 (e5102ae8). [Captures Chromium](https://github.com/glloq/AGI-R/tree/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/assets/arc-inspecteur). Catalogue de 26 jeux répartis en 6, 8, 10 et 2. Aucune nouvelle génération dans les 18 anciens jeux par simple ouverture.

1. Construire, Outils, Mini-jeux. Sélectionner une borne ou en créer une. La fiche présente directement les quatre générations, le nombre de titres et le châssis. Essayer G2 et Inspection CMS. Les erreurs permises sont visibles, le score à atteindre ne l’est pas.
2. Modifier le titre puis annuler. La borne retrouve sa configuration. Choisir une autre génération, adapter la difficulté et essayer au toucher avant de confirmer. Les jeux retirés sont indiqués. La conversion est annulable en une étape.
3. Confirmer, exporter puis rouvrir le JSON. Vérifier le titre, le menu et la difficulté. La graine est consultable et modifiable dans Réglages avancés. Règle et commandes décrit les entrées du titre actif.

Les parcours ARC-01, ARC-Lab et Optique du fichier mini-jeux-fiche.spec.ts passent localement sur le build Studio, avec délais locaux étendus, y compris les changements G0 → G2 → G3 → G1, soumissions WebGL des deux coques, réouverture de Microcode et victoires tactiles avant confirmation. La branche conserve le correctif d’export de main dcdcb973, sans changement de seuil. Sur le poste local, le test de Complexe en Éco a rouvert le niveau puis dépassé les 240 secondes pendant le trajet. Vérifier les jobs push pour la qualification en CI. Pas de qualification sur PC ancien. G3 V9 attend sa source validée.
