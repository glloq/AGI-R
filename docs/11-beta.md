# Pré-bêta : ce qu’il faut essayer et comment le signaler

La pré-bêta rassemble tout ce qui est prévu pour la bêta, **implémenté et testé automatiquement** (unités, e2e en Chromium logiciel), mais **non qualifié sur anciens PC** : aucune mesure GPU ni de mémoire vidéo n’a encore été faite sur matériel réel (voir [STATUS](STATUS.md)). Le but des essais est de trouver ce qui est illisible, trop difficile, cassé ou trop lent.

## Accès

- **En ligne** : [AGI-R Studio](https://glloq.github.io/AGI-R/) (Démo 1 · Réveil), [démos joueur](https://glloq.github.io/AGI-R/?page=jouer&scene=reveil), [campagne « Complexe R‑01 »](https://glloq.github.io/AGI-R/#/play), [Benchmark](https://glloq.github.io/AGI-R/#/benchmark).
- **Depuis le dépôt** : `npm ci` puis `npm run dev`, ou `npm run build` puis `npm run preview`.
- **Archive CI** : une exécution réussie fournit `agi-r-beta` dans GitHub Actions. Extraire son contenu dans un dossier `AGI-R`, lancer `python -m http.server 8000` depuis le dossier parent et ouvrir `http://localhost:8000/AGI-R/`. L’archive utilise la même base statique que GitHub Pages.

Les commandes sont dans **Aide** (barre du haut). Le profil graphique, le compteur de performances (« Afficher les mesures ») et les sons (« Sons ») sont dans **Réglages**. Réinitialiser la scène avant de comparer deux profils.

## Parcours 1 — La campagne (Player)

`#/play` : sept salles enchaînées (atelier, annexe, salle des relais, baie optique, chambre forte, puits des niveaux, cœur du complexe) avec sauvegarde locale, objets transportés d’une salle à l’autre et carnet du robot (**N**).

À vérifier : la salle se comprend sans aide extérieure ; la progression et « Progression sauvegardée » s’affichent ; « Recommencer la salle » remet la salle dans son état d’arrivée sans perdre ni dupliquer l’objet transporté ; recharger la page reprend au dernier point ; le carnet garde les indices vus. Noter la durée et les blocages.

## Parcours 2 — Les salles de présentation (Studio)

Chaque lien ouvre la salle fermée d’une famille ; le menu « Station » place le robot devant un montage et affiche sa consigne. Les anciens liens (`?scene=switch`, `?scene=moire`…) ouvrent la salle de leur famille devant la bonne station.

| Salle | Lien relatif | Stations et point à vérifier |
|---|---|---|
| Portes et commandes | `?page=studio&scene=portes` | Interrupteur, double commande temporisée (4 s), plaque et compteur (3 impulsions), terminal et indice, coulisse et sélecteur |
| Mémoire, séquences et capteurs | `?page=studio&scene=logique` | Mémoire puis remise à zéro, séquence A → C → B, minuterie et bascule, alignement face à la balise (1 s), levier et transmission (cran central) |
| Objets, modules et console | `?page=studio&scene=objets` | Module et socle sans duplication, deux modules, bloc poussé sur la plaque, console AGI-R et disquettes (« Accès porte » ouvre la niche) |
| Rayons, miroirs et filtres | `?page=studio&scene=optique` | Réflexion, manivelle ×2, somme 1,57 rad, obturateur, miroir vers le plafond, pince et miroir mobile (G, T), filtre rouge ; aussi en profil économique |
| Photo et secrets visuels | `?page=studio&scene=photo` | En vue robot (A) : photo (E), projection (P). Indice photographique, moiré (« 7 »), secret en deux images (« 4 ») |
| Lumières et marquages | `?page=studio&scene=lumieres` | Plafonnier, projecteur et ombre-indice, capteur éclairé par la lampe du robot (F) ; marquages révélés par une lampe, code du plafond |
| Hauteurs et passerelles | `?page=studio&scene=hauteurs` | Escaliers (marches de 6 cm), mezzanine sur piliers (passer dessous), passerelle à 2,4 m, ascenseurs cyclique et automatique, chute au coin sans garde-corps, bloc poussé qui tombe sur la plaque, caisse montée par l’ascenseur cyclique jusqu’à la plaque du sommet |
| Plateformes, ascenseurs et mezzanine | `?page=studio&scene=plateformes` | Rampe et plateforme, passage bas tête baissée (é), ascenseurs à appel, cyclique et automatique |
| Une seule lampe | `?page=studio&scene=lampe` | Salle noire au départ ; l’interrupteur allume la lampe centrale ; les ombres tombent tout autour dans chaque profil ; la lampe du robot (F) porte des ombres en normal |
| Démos joueur | `?page=jouer&scene=reveil`, `bureaux`, `laboratoire`, `hangar` | Chaque démo se finit sans aide ; Bureaux : batterie limitée, échelle humaine (passer sous les bureaux et la table) ; Hangar : dévers (la chenille côté bas descend, le châssis reste presque droit), lattes (une chenille à la fois), seuil de 12 cm franchi seulement en sautant, lampe et saut par disquette |
| Galeries du kit | `?page=studio&scene=galerie-kit`, `galerie-voix` | Deux salles en deux ailes (stations `kit`, `objets-base`, `surveillance`, `haut-parleurs`) : chaque asset lisible, sans trou ni face inversée ; chaque objet d’énigme sert sa mécanique |

Pour chaque salle : un indice nécessaire reste visible dans tous les profils ; l’ombre du robot et des objets déplacés suit leur position ; aucune paroi à mi-hauteur ne laisse voir l’extérieur.

## Parcours 3 — Construire et échanger (Studio)

1. « Nouvelle salle » : choisir un modèle par son image, puis « Créer et éditer ».
2. Glisser des éléments du catalogue dans la vue 3D, les régler dans le panneau de droite (dimensions, matériau par face, marquages, lumières, liaisons) ; annuler et rétablir.
3. « Style de la salle » : habiller sol, murs, plafond et lumière en une étape.
4. Secret visuel : importer les images A et B comme textures, puis les poser sur deux faces dans l’inspecteur.
5. Désactiver « Éditer » pour jouer la salle, puis y revenir ; dans la vue, essayer les outils (main, sélection, déplacer, tourner, échelle) et la barre de réglages (grille, rotation, actions sur la sélection).
6. **Échanger** : « Exporter » puis « Exporter la salle avec ses images » écrit un seul fichier JSON ; « Charger » puis « Ouvrir une salle JSON » le rouvre ailleurs avec ses textures. La fenêtre « Exporter » exporte la salle en GLB pour Blender, puis réimporte le GLB remodelé : les liaisons et les collisions restent celles du JSON. Il exporte aussi le pack de kit et active un pack remodelé ; « Revenir au kit procédural » l’annule.

À vérifier : rien ne se perd entre l’édition et le jeu ; un fichier modifié à la main est refusé avec un message clair ; la salle rouverte se joue à l’identique.

## Signaler un problème

Noter : le lien exact (avec `scene` et `station`), le navigateur et la machine (processeur, carte graphique, mémoire), le profil graphique, les étapes suivies, le résultat attendu et le résultat observé. Joindre si possible :

- la **salle** (« Exporter la salle avec ses images ») si elle a été modifiée ;
- les **mesures** exportées depuis Benchmark pour un problème de lenteur.

## Limites connues de la pré-bêta

- **Anciens PC : NON QUALIFIÉ.** Les tests automatisés utilisent le rendu logiciel ; la série B01–B06 sur matériel reste à faire.
- Les reflets d’environnement sont réservés au profil « Qualité » (coût mesuré en rendu logiciel : jusqu’à deux fois moins d’images par seconde) ; les profils normal et économique gardent les finis des matériaux, éclairés par les lampes de la salle.
- Les blocs poussés franchissent un rebord de 7 cm, tombent, s’empilent et montent sur un ascenseur ; les objets portés à la main ne s’empilent pas et les collisions restent alignées sur les axes (pas d’OBB).
- Le GLB de salle n’emporte pas encore les UV ni les textures des surfaces (le pack de textures et le fichier « salle avec ses images » le font).
- Aucun playtest humain de la campagne n’a encore été mené : difficulté et durée sont à évaluer.

## Mesurer une machine : scénarios B01–B06

C’est la mesure qui manque pour qualifier les anciens PC. Ouvrir [Benchmark](https://glloq.github.io/AGI-R/#/benchmark) sur la machine à tester, navigateur en plein écran, rien d’autre d’ouvert, portable branché sur le secteur.

1. Choisir le profil graphique dans **Réglages** : « Normal » pour une machine avec Intel HD 520 et 8 Go, « Économique » pour une HD 4400/4600 avec 4 Go.
2. Dans « B01–B06 · Scénarios déterministes », choisir un scénario et **Protocole complet** : 10 s d’échauffement puis 120 s de mesure, 3 passes, soit environ 7 minutes par scénario. Le robot suit seul une trajectoire fixe : ne pas toucher au clavier.
3. À la fin, **Exporter le scénario JSON** (ou CSV) et envoyer le fichier avec le modèle exact de la machine.

| Scénario | Ce qu’il charge |
|---|---|
| B01 Géométrie, matériaux et instances | Galerie du kit low poly |
| B02 Lumières et ombres | Salle « Hauteurs » : lumière principale avec ombre, plafonniers, ascenseurs |
| B03 Robot et collisions | Démo 2 · Bureaux : étage à taille humaine, contacts répétés avec les murs et le mobilier |
| B04 Optique et shaders | Baies optiques : rayons, miroirs, filtres |
| B05 Transitions et fuites | Une salle différente toutes les 6 s, temps de chargement et mémoire |
| B06 Salle mixte | Démo 4 · Hangar : mezzanine, ascenseur, console, terrain accidenté, décor |

Le fichier contient : images par seconde, percentiles de l’intervalle entre images, travail CPU, temps GPU si le navigateur le donne (sinon « N/A »), pauses de plus de 250 ms, appels de rendu, mémoire des textures estimée, ticks perdus, GPU et pilote tels que le navigateur les annonce, commit de la version. Le tableau indique si les critères proposés pour le profil normal sont atteints ([03-performance](03-performance.md) : 19 à 20,5 i/s, p95 de l’intervalle ≤ 55 ms, p95 CPU et GPU < 45 ms, aucune pause). Un résultat reste **NON QUALIFIÉ** tant que les machines de référence n’ont pas toutes été mesurées. « Essai court » sert seulement à vérifier que tout fonctionne.

## Mesurer le chargement B07

Ouvrir [Benchmark](https://glloq.github.io/AGI-R/#/benchmark), sélectionner un mode de chargement puis cliquer sur **Rejouer le démarrage**. Garder le profil graphique et la résolution identiques. Exporter le JSON après le chargement du robot. Pour chaque mode, comparer trois démarrages avec cache froid et trois rechargements dans le même contexte. Relever le navigateur, le matériel et le réglage de cache utilisé.

Le premier rendu, les temps de transfert et de décodage, les octets lus et réservés, le retard de la boucle d’événements et les tâches longues permettent de comparer les démarrages. Les valeurs HTTP peuvent refléter une validation de cache. Les réservations de la file couvrent les données source. Les mesures GPU et la qualification d’anciens PC exigent des essais séparés.

Pour répéter automatiquement ces 18 essais sur un build statique déjà servi, lancer `AGI_R_CHROMIUM=/usr/bin/chromium node tools/benchmark-loading.mjs 'http://127.0.0.1:4173/AGI-R/#/benchmark'`. Le script utilise SwiftShader et écrit les échantillons JSON sur la sortie standard.
