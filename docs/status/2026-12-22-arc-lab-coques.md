# Lab · châssis compacts

Branche codex/arc-lab-coques, dépend de #408 (6d6a0cdc). Les GLB G0 et G2 sont repris sans modification depuis 41f9ea07, branche codex/arc-04-meshes-g0-g2. G1 et les bornes historiques conservent leur géométrie. La V9 G3 n’était pas encore disponible à cette révision, le châssis classique reste temporairement visible pour G3. Aucun remplacement de modèle importé.

1. Dans Construire, Mini-jeux, créer Raquettes. Choisir G0, vérifier le format annoncé puis appliquer. Cadrer la sélection avec F. Annuler puis rétablir. Le changement adapte les dimensions en conservant le niveau de la base et la rotation.
2. Passer à G2 puis G1. Vérifier la vitre et les commandes dans la scène. [Captures](https://github.com/glloq/AGI-R/tree/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/assets/arc-lab-coques). Les fichiers existants ne sont pas réécrits. Un ancien volume moderne conserve sa boîte, le GLB garde ses proportions et repose sur la base.
3. Sélectionner Caisses en Découverte, graine 3001, et ouvrir la borne côté joueur. Deux poussées vers le haut doivent allumer le signal. Échap rend le monde actif.

Chromium local dans le Lab, build Studio de Vite avec délais étendus. Les requêtes GLB et les soumissions WebGL de géométrie non indexée (618 puis 660 sommets hors vitre) sont observées dans mini-jeux-fiche.spec.ts. Les deux sources ont été relues dans les tests de géométrie pour valider la vitre et les quatre orientations. 570 tests ciblés réussis, typecheck, ESLint ciblé, budget et audit des imports. Voir le workflow push pour le scénario joueur et les suites complètes. Matériel ancien non qualifié.
