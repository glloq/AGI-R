# O02a — Comparaison initiale des représentations UI/UX
Date : 2026-12-15. Départ 8764afb2eba3368952d08323c110058781886889. Révision UI/UX 0.6. Étude autonome, aucune modification du Lab ni du moteur. G0/G1 non franchis, G2 en attente de validation auteur.

## 1. Prototype reproductible
[AGIR-Automatiser-O02.html](prototypes/AGIR-Automatiser-O02.html) : fichier HTML autonome, sans dépendance, 16672 octets (16,28 Kio), à ouvrir localement dans un navigateur. SHA Git blob attendu : 0b4e40370ffc73df5e511b9c9b20f5c948afd9e6. Trois présentations d'une même configuration simplifiée, mêmes choix et simulateur. La V15 est une référence visuelle (thème sombre, trois panneaux, feuilles, inspecteur), pas un moteur repris. Le prototype O02 est volontairement distinct : pas de câblage libre, drag-and-drop, moteur 3D, champs complets ou sauvegarde native.

| Variante | État initial | Édition |
|---|---|---|
| A Graphe prioritaire | Lien d'état présélectionné | Trois cartes ordonnées avec menus source/condition/destination, y compris projection de réaction (pas un fil natif) |
| B Réactions prioritaires | Réaction présélectionnée | Fiche avec Quand ou Tant que, condition et action |
| C Hybride contextuel | Intention à choisir | Fiche pour réaction, cartes pour lien d'état |
Les trois peuvent créer les deux sémantiques ; une projection de réaction ne transforme jamais l'événement en fil natif. Aucun modèle Room réel n'est émis. Le bouton Enregistrer applique uniquement la configuration de la maquette. La maquette ne valide pas les contraintes natives, collisions, priorités, ordonnancement par tick ni performance du vrai jeu.

Socle commun : Outils/Auteur/Système/Arbre, deux feuilles Sas/Atelier, mini-plan schématique de Room, inspecteur source/cible et dépendances, fermer/réouvrir sans perdre configuration, banc de test manuel, journal borné 20, compteur des gestes d'édition et durée, erreurs de configuration, essais abandonnés avec modifications, export JSON des essais. Un essai est enregistré à la première configuration correcte ; les gestes ultérieurs ne réécrivent pas cette mesure. Changement de variante/scénario ou Nouvel essai réinitialise configuration et simulateur, conserve l'historique de la session. Pas de persistance entre rechargements : exporter avant de quitter. Les catégories métier affichées en texte sont indicatives, pas un catalogue fonctionnel. Pas de zoom/pan dans ce prototype.

## 2. Scénarios comparés
| Scénario | Consigne | Vérification simulation |
|---|---|---|
| T1 / UX-01 S01 | Quand bouton actionné → ouvrir porte | ouvrir à l'appui, rester ouverte au relâchement |
| T2 / UX-02 S02 | Tant que présence → ouvrir | ouvrir à présence, fermer au départ |
| T3 / UX-05 | Tant que présence ET code valide → ouvrir | présence seule insuffisante, ouverture avec code, fermeture au départ |
Les valeurs de test ne modifient pas la configuration enregistrée. Réarmement remet les entrées/sorties à zéro, conserve la logique.

## 3. Mesures des parcours scriptés
Chromium local via Playwright Python (page.set_content, sans checkout du repo). Viewport 1366×768. Procédure identique par mode et scénario : sélectionner mode et scénario, Nouvel essai, choisir intention si nécessaire, renseigner source, condition si nécessaire, destination, Enregistrer ; contrôler correspondance puis actionner boutons de test. Chaque changement de sélection et action d'édition compte un geste logique (pas chaque clic d'ouverture du select). Navigation, choix scénario, reset et test exclus. Mesure au premier enregistrement correct. Résultats constatés :
| Variante | T1 | T2 | T3 | Total |
|---|---:|---:|---:|---:|
| A | 4 | 3 | 4 | 11 |
| B | 3 | 4 | 5 | 12 |
| C | 4 | 4 | 5 | 13 |
Neuf configurations correctes, vérifications fonctionnelles des trois scénarios réussies pour les trois variantes, aucune exception JS. Les durées Playwright ne sont pas représentatives de l'usage humain, elles ne sont pas utilisées pour classer les solutions. Comptage dépend de la présélection intention A/B, pas d'une comparaison de moteurs ni d'un avantage prouvé de la représentation graphique. Les parcours utilisent des menus identiques et un graphe schématique, pas les vrais gestes de câblage. La différence A/B/C mesure surtout le coût du choix initial. Impossible d'en déduire une préférence humaine ou un gain sur le Lab.

Autres assertions exécutées : fermeture Sas conserve active et passe Atelier ; réouverture depuis Auteur conserve active ; erreur sur configuration incorrecte incrémente erreurs, abandon enregistré au nouvel essai ; réarmement conserve logique ; navigation Système→Porte→Atelier→Localiser logique revient Sas ; export JSON vérifié (deux essais dont abandon) ; zéro exception.
 
## 4. Surface de travail
Mesures scrollWidth/clientWidth et largeur stage après changement viewport (pas benchmark temps) :
| Résolution | Largeur du centre | Débordement horizontal document |
|---|---:|---|
| 1366×768 | 851 px | 0 px |
| 1440×900 | 925 px | 0 px |
| 1920×1080 | 1405 px | 0 px |
| 800×600 | 410 px | 0 px |
| 390×844 | 390 px | 0 px (panneaux empilés) |
Capture 1366×768 inspectée : trois panneaux lisibles, barre de scénario et banc occupent une part significative de la hauteur ; le centre scrolle. Sur 800 px le centre est étroit malgré absence de débordement ; 390 px empile les panneaux, non qualifié pour créer des circuits. Réduire les barres d'étude (scénario, mesures, export) dans le Lab, rendre inspecteur et banc repliables, proposer mode focus. Les vues A/B/C ont la même largeur par construction. Vérification clavier/accessibilité et tâches longues encore à mener.

## 5. Conclusion intermédiaire
C reste candidat architectural pour la complémentarité et l'intention explicite, **pas** vainqueur ergonomique. A/B ont chacun un cas court où leur présélection économise un geste. Recommandation O02b : hybride contextuel sans écran de choix systématique quand intention déduite du contexte (ajout réaction / tirer fil / action depuis objet), avec libellé visible Quand/Tant que et changement explicite. Comparer à choix neutre pour toutes variantes et à présélection contextuelle identique. Un menu « ajouter » global neutre peut garder deux intentions. Ne jamais convertir une logique existante en changeant de présentation. Ne pas supprimer la fiche de réaction, ne pas imposer le graphe pour les suites simples.
 
## 6. Prochaine itération O02b
Comparer sur maquette plus réaliste :
- création directe depuis objet sélectionné, port ou étape, palette contextuelle et recherche ;
- feuilles avec plusieurs logiques réelles représentées, vue mixte, dépendances entre pièces, sous-nœuds et réaffectation ;
- scénario capsule/robot/caméra, ZIA selon statistiques et cycle de manutention ; mêmes données et critères dans variantes, sans inventer des ports natifs ;
- banc repliable et panneaux redimensionnables, navigation clavier et souris, écran 1366×768 ;
- mesurer temps, gestes (définition commune), erreurs, hésitations, scroll, retours, surface et préférence auteur ; randomiser ordre des variantes ou alterner ; séparer essais d'entraînement et mesurés.
Le prototype O02a couvre seulement une première tranche des tâches UX-01/02/03/05/09/21, pas tous UX-01–23 ni S01–S42. Aucun PASS runtime. Gate G2 ouvert ; demander validation auteur sur maquette et choix structurants, obtenir baseline Lab et qualification O00 avant intégration.
