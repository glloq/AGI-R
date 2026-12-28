# ADR 0070 — Mode « Animer » : un espace de travail dans le Lab, des usages déduits

Date : 2026-12-04. Statut : accepté, implémenté et testé (unitaire, navigateur en rendu logiciel) ; non qualifié matériel ; aucun auteur humain ne l'a encore essayé.

## Contexte

L'atelier d'animation (ADR 0062) ajoutait un panneau sous la vue d'édition du Studio, plafonné à 44 % de la hauteur. Retours du concepteur après usage :

- le bouton « Animer » restait dans la barre du haut pendant le test du jeu, où seul « Éditer » a un sens ;
- le catalogue (à gauche) et l'inspecteur d'objet du Lab (à droite) occupent la fenêtre sans servir à animer ;
- la timeline est trop petite, la vue 3D trop grande : pour animer, il suffit de voir ce qui bouge ;
- les animations sont en vrac ; celles du robot demandent trop de gestes ;
- question ouverte : comment avoir une **page propre** aux animations.

## Décision

1. **Le mode réorganise la fenêtre, il n'en ouvre pas une autre.** Même page, même session, même moteur, même historique. La grille du Studio est redistribuée par CSS quand le mode est actif : bibliothèque à gauche sur toute la hauteur, aperçu réduit et réglages d'animation en haut, panneau (timeline et onglets) en bas sur 60 % de la hauteur disponible (30 à 78 %, réglable, mémorisé). Aucun élément n'est dupliqué.
2. **Ce qui ne sert pas à animer est retiré du mode** : onglet « Catalogue », inspecteur d'objet du Lab. L'arborescence reste, pour sélectionner.
3. **Le bouton « Animer » n'existe qu'en édition.** Tester depuis le mode garde le panneau de diagnostic sous le jeu ; « Éditer » ramène à l'atelier.
4. **L'aperçu se cadre sur l'animation.** Cinq vues (cadrer l'animation, dessus, libre, caméra de l'animation, robot), toutes servies par la caméra de l'éditeur existante. Le cadrage est posé une fois par changement de vue ou d'animation, jamais à chaque image : ni second rendu ni second contexte WebGL, la cadence (20 images/s, 30 au plus) ne change pas.
5. **Les animations sont rangées par usage, et l'usage est déduit.** Ambiance, mécanisme, séquence, cinématique, robot : une fonction pure lit ce que le clip contient et ce qui le démarre. Rien n'est ajouté au schéma (v26 inchangé), aucune migration, un classement qui ne peut pas être périmé. Chaque usage a son « + », qui crée une animation prête pour lui.
6. **Un volet « Robot »** dans le panneau : les actions de R-01 en liste, réglages à côté, palette en un clic. Il édite la piste « Robot » existante : pas de seconde représentation.

## Une page à part : voies examinées

| Voie | Pour | Contre | Suite |
|---|---|---|---|
| A. Espace de travail dans le Lab (décision ci-dessus) | Un seul moteur, un seul document, un seul historique ; aucun coût de chargement de plus ; l'aperçu est la vraie vue d'édition | Reste dans la page du Lab : pas d'adresse propre, pas de second écran | **Fait** |
| B. Adresse directe vers l'atelier (`…&atelier=animer`, entrée au menu d'accueil) | Donne « une page » au sens d'un lien et d'un point d'entrée, pour presque rien ; rien n'est dupliqué | Ce n'est qu'un raccourci vers A | Recommandée comme prochaine étape |
| C. Fenêtre détachée pour la timeline et les réglages (`window.open` + `BroadcastChannel`), aperçu dans le Lab | Second écran : toute une fenêtre pour la timeline | Deux fenêtres à tenir synchronisées (sélection, tête de lecture, historique) ; bloqueurs de fenêtres ; le Canvas de la timeline doit vivre hors de la session | À faire seulement si un auteur le demande après essai |
| D. Page autonome `?page=animations` avec son moteur et sa vue | Indépendance complète | Second contexte WebGL et seconde copie de la salle en mémoire, à l'opposé de la priorité aux anciens PC ; deux historiques à réconcilier ; duplique la session | Écartée |
| E. Page « bibliothèque » hors salle pour les fichiers `agi-r-animations` | Gérer proprement des animations réutilisables entre niveaux : classer, renommer, prévisualiser sur un objet témoin | Ne remplace pas l'atelier ; demande un format de collection et un objet témoin | Complément possible, indépendant de A à D |

## Écarté

- **Un champ « usage » dans le clip** : il faudrait une migration et il pourrait contredire le contenu (une « ambiance » qui attend un signal).
- **Des groupes libres créés par l'auteur** : le champ « dossier » existe toujours dans les données ; l'afficher en plus des usages ferait deux classements concurrents dans une colonne de 260 px.
- **Une seconde vue 3D** (incrustation, vue caméra à côté de la vue libre) : un rendu de plus par image, contraire au contrat de performance.
- **Garder le catalogue en onglet replié** : on ne pose pas d'objet en animant ; quitter le mode est un clic et garde la sélection.

## Conséquences

- La timeline passe d'environ 44 % à 60 % de la hauteur, et à toute la largeur moins la bibliothèque. Mesuré dans Chromium à 1440 × 900 : panneau 1136 × 489, aperçu 804 × 320.
- La page ne défile plus dans le mode aux quatre tailles testées (elle défilait à 1 366 px et moins).
- Poser ou régler un objet demande de quitter le mode.
- Le classement suit le contenu : une animation peut changer de groupe quand on la modifie.
- `animation-editor` grossit (volet « Robot », vues, usages) ; chiffres dans [STATUS](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/STATUS.md). Ce fichier n'est chargé qu'à l'ouverture du mode.
