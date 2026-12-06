# ADR 0095 — Resource Monitor et budgets de conception

Date : 2026-12-06. Statut : accepté, implémenté et testé (unitaire, navigateur en rendu logiciel). Seuils initiaux non mesurés ; non qualifié sur matériel. Détail : [docs/51](../51-resource-monitor.md).

## Contexte

Le Lab ne disait pas à l'auteur ce que son niveau coûte. Des pièces existaient, mais séparées :
- le manifeste du niveau (lumières, cartes d'ombre, alertes) ;
- les diagnostics de session (FPS, compteurs) ;
- la page Benchmark (qualification) ;
- le plan 2D.

Un auteur peut donc dépasser le contrat de [docs/03](../03-performance.md) sans le voir avant le test sur une vieille machine. La demande : un moniteur centralisé, avec une barre permanente, des budgets par profil cible, des recommandations non destructives et un rapport avant export. Le Player ne doit pas recevoir ce code.

## Décision

1. **Profil de conception enregistré dans le niveau** (`settings.resources.target`, salle **v47**, migration qui ne change que la version) :
   - cinq profils : Ultra Low, **Low Spec** (défaut), Balanced, Standard, Libre ;
   - **séparé** des profils graphiques du joueur (Éco / Normal / Qualité) ; il ne change aucun contenu ni réglage moteur ;
   - chaque profil se compare à un profil de docs/03 : Éco, Normal, Normal, Qualité, Qualité.
2. **Un registre unique des seuils** (`content/resources/budgets.ts`, `RESOURCE_BUDGETS_VERSION = 1`). Chaque métrique a :
   - un identifiant stable, une catégorie (GPU / CPU / Mémoire / Export), une unité, une portée ;
   - des budgets par profil, un chiffre du contrat docs/03 quand il existe, une méthode.

   Les seuils sont **indicatifs** et se recalent par mesure dans un ADR. Le contrat FPS ne bouge pas.
3. **Le contrat docs/03 reste au-dessus** : une valeur au-delà d'un chiffre de docs/03 donne une alerte dans **tous** les profils, Libre compris, même si le budget du profil est plus large.
4. **Score = maximum, jamais moyenne** : catégorie = max de ses métriques ; global = max des catégories.
   - Budget nul = interdit, sans division par zéro.
   - Valeur inconnue = `null`, affichée « inconnu », jamais 0 ; l'analyse est alors partielle.
5. **Provenance explicite** de chaque valeur : calculée, estimée, mesurée ou inconnue.
6. **Portée « scénario »** : une salle est évaluée avec ses voisines par une porte et les ressources globales (pire contexte visible). Le niveau prend le pire scénario, plus les ressources résidentes et l'export.
7. **Analyse pure, recensement séparé** :
   - `analyzeLevel` est sans DOM ni Three.js ;
   - le recensement de la vue (`rendering/resource-census.ts`) donne triangles, appels, géométries et textures uniques, dédupliqués par tampon.

   L'édition estime le décor statique **fusionné par matériau**, comme le jeu, pour que les deux modes concordent.
8. **Événementiel, sans boucle** : analyse différée de 250 ms, seulement si le document, la vue, le profil ou l'export changent. Mesures d'exécution par l'événement `diagnostic` existant (2 Hz). Aucun `requestAnimationFrame`, aucun rendu en plus.
9. **Aucune modification automatique** :
   - les recommandations sont classées information / sûr / à vérifier / interdit ;
   - les éléments d'énigme et les spots d'indice sont interdits ;
   - une optimisation est une fonction pure qui rend un document neuf (ou refuse), validée par `editor.commit` : annulable.
10. **Export conscient** :
    - rapport dans la fenêtre d'export (poids gzip mesuré ou estimé, dépendances lues dans IndexedDB) ;
    - premier clic intercepté pour un niveau dépassé (« Exporter malgré le dépassement ») ;
    - les refus techniques de l'export restent inchangés.
11. **Lab seulement** : moniteur, analyse et registre sont chargés par `import()` dynamique. Le Player n'importe que l'énumération des profils pour son schéma de salle.

## Conséquences

- L'auteur voit en continu le facteur limitant, la salle critique et les trois plus gros contributeurs, et peut aller à l'élément (« Ouvrir »).
- Des **écarts voulus** avec docs/03 sont visibles par l'alerte de contrat :
  - Ultra Low, appels 60 > Éco 50 ;
  - Low Spec, corps 25 > Normal 15 ;
  - Low Spec, lumières 4 > Normal 3.

  À recaler après mesure.
- Les appels de rendu sont estimés sans élimination hors champ : l'estimation du scénario est pessimiste face au compteur mesuré.
- Le temps GPU reste dans la page Benchmark ; les mesures du Lab ne qualifient aucun matériel.
- Mesuré sur `dist/` :
  - fermeture statique du Player +683 octets (+310 gzip) ;
  - chunks Lab : `resource-monitor` 48,9 kB (17,8 kB gzip), CSS 5,3 kB, `budgets` 12,8 kB (4,9 kB gzip).
- **Lisibilité (même jour, interface seulement)** :
  - noms simples (« Objets dessinés », « PC modeste ») et verdict en une phrase qui nomme la salle ; « ≈ » devant les estimations ;
  - écart affiché 6 s dans la barre après une modification ;
  - coût de la sélection dans l'inspecteur ; impact d'un ajout au survol du catalogue.

  Aucun graphique animé, aucun clignotement, aucune note globale en plus. Fermeture du Player alors à +953 octets (+393 gzip) ; `resource-monitor` 58,5 kB (20,7 kB gzip). Voir docs/51 § 5, 8, 9, 13.
