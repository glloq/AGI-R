# Pré-bêta : ce qu’il faut essayer et comment le signaler

La pré-bêta rassemble tout ce qui est prévu pour la bêta, **implémenté et testé automatiquement** (unités, e2e en Chromium logiciel), mais **non qualifié sur anciens PC** : aucune mesure GPU ni de mémoire vidéo n’a encore été faite sur matériel réel (voir [STATUS](STATUS.md)). Le but des essais est de trouver ce qui est illisible, trop difficile, cassé ou trop lent.

## Accès

- **En ligne** : [AGI-R Studio](https://glloq.github.io/AGI-R/) (vitrine), [campagne « Complexe R‑01 »](https://glloq.github.io/AGI-R/#/play), [Benchmark](https://glloq.github.io/AGI-R/#/benchmark).
- **Depuis le dépôt** : `npm ci` puis `npm run dev`, ou `npm run build` puis `npm run preview`.
- **Archive CI** : une exécution réussie fournit `agi-r-beta` dans GitHub Actions. Extraire son contenu dans un dossier `AGI-R`, lancer `python -m http.server 8000` depuis le dossier parent et ouvrir `http://localhost:8000/AGI-R/`. L’archive utilise la même base statique que GitHub Pages.

Les commandes sont dans **Aide** (barre du haut), le profil graphique et le compteur de performances (« Afficher les mesures ») dans **Réglages**. Réinitialiser la scène avant de comparer deux profils.

## Parcours 1 — La campagne (Player)

`#/play` : six salles enchaînées (atelier, annexe, salle des relais, baie optique, chambre forte, cœur du complexe) avec sauvegarde locale, objets transportés d’une salle à l’autre et carnet du robot (**N**).

À vérifier : la salle se comprend sans aide extérieure ; la progression et « Progression sauvegardée » s’affichent ; « Recommencer la salle » remet la salle dans son état d’arrivée sans perdre ni dupliquer l’objet transporté ; recharger la page reprend au dernier point ; le carnet garde les indices vus. Noter la durée et les blocages.

## Parcours 2 — Les salles de présentation (Studio)

Chaque lien ouvre la salle fermée d’une famille ; le menu « Station » place le robot devant un montage et affiche sa consigne. Les anciens liens (`?scene=switch`, `?scene=moire`…) ouvrent la salle de leur famille devant la bonne station.

| Salle | Lien relatif | Stations et point à vérifier |
|---|---|---|
| Vitrine | `?page=studio&scene=showcase` | Chaque station se comprend avec son panneau mural |
| Portes et commandes | `?page=studio&scene=portes` | Interrupteur, double commande temporisée (4 s), plaque et compteur (3 impulsions), terminal et indice, coulisse et sélecteur |
| Mémoire, séquences et capteurs | `?page=studio&scene=logique` | Mémoire puis remise à zéro, séquence A → C → B, minuterie et bascule, alignement face à la balise (1 s), levier et transmission (cran central) |
| Objets, modules et console | `?page=studio&scene=objets` | Module et socle sans duplication, deux modules, bloc poussé sur la plaque, console AGI-R et disquettes (« Accès porte » ouvre la niche) |
| Rayons, miroirs et filtres | `?page=studio&scene=optique` | Réflexion, manivelle ×2, somme 1,57 rad, obturateur, miroir vers le plafond, pince et miroir mobile (G, T), filtre rouge ; aussi en profil économique |
| Photo et secrets visuels | `?page=studio&scene=photo` | En vue robot (A) : photo (E), projection (P). Indice photographique, moiré (« 7 »), secret en deux images (« 4 ») |
| Lumières et marquages | `?page=studio&scene=lumieres` | Plafonnier, projecteur et ombre-indice, capteur éclairé par la lampe du robot (F) ; marquages révélés par une lampe, code du plafond |
| Hauteurs et passerelles | `?page=studio&scene=hauteurs` | Escaliers (marches de 6 cm), mezzanine sur piliers (passer dessous), passerelle à 2,4 m, ascenseurs cyclique et automatique, chute au coin sans garde-corps, bloc poussé qui tombe sur la plaque, caisse montée par l’ascenseur cyclique jusqu’à la plaque du sommet |
| Plateformes, ascenseurs et mezzanine | `?page=studio&scene=plateformes` | Rampe et plateforme, passage bas tête baissée (é), ascenseurs à appel, cyclique et automatique |
| Robot et échelle | `scene=battery`, `scene=demo`, `scene=kit` | Batterie limitée, bureau à taille humaine (passer sous la table), galerie du kit |

Pour chaque salle : un indice nécessaire reste visible dans tous les profils ; l’ombre du robot et des objets déplacés suit leur position ; aucune paroi à mi-hauteur ne laisse voir l’extérieur.

## Parcours 3 — Construire et échanger (Studio)

1. « Nouvelle salle » : choisir un modèle par son image, puis « Créer et éditer ».
2. Glisser des éléments du catalogue dans la vue 3D, les régler dans le panneau de droite (dimensions, matériau par face, marquages, lumières, liaisons) ; annuler et rétablir.
3. « Style de la salle » : habiller sol, murs, plafond et lumière en une étape.
4. « Secret visuel… » : générer deux images, les ajouter à la salle.
5. Désactiver « Éditer » pour jouer la salle, puis y revenir ; activer les couches de débogage (collisions, lumières, zones) dans le panneau Tests.
6. **Échanger** : « Exporter la salle avec ses images » écrit un seul fichier JSON ; « Ouvrir une salle JSON » le rouvre ailleurs avec ses textures. Le même panneau exporte la salle en GLB pour Blender, puis réimporte le GLB remodelé : les liaisons et les collisions restent celles du JSON. Il exporte aussi le pack de kit et active un pack remodelé ; « Revenir au kit procédural » l’annule.

À vérifier : rien ne se perd entre l’édition et le jeu ; un fichier modifié à la main est refusé avec un message clair ; la salle rouverte se joue à l’identique.

## Signaler un problème

Noter : le lien exact (avec `scene` et `station`), le navigateur et la machine (processeur, carte graphique, mémoire), le profil graphique, les étapes suivies, le résultat attendu et le résultat observé. Joindre si possible :

- le **rejeu** (« Exporter l’état et le rejeu » dans le panneau Tests) : il rejoue les mêmes actions au même tick ;
- la **salle** (« Exporter la salle avec ses images ») si elle a été modifiée ;
- les **mesures** exportées depuis Benchmark pour un problème de lenteur.

## Limites connues de la pré-bêta

- **Anciens PC : NON QUALIFIÉ.** Les tests automatisés utilisent le rendu logiciel ; la série B01–B06 sur matériel reste à faire.
- Les reflets d’environnement sont réservés au profil « Fluidité » (coût mesuré en rendu logiciel : jusqu’à deux fois moins d’images par seconde) ; les profils normal et économique gardent les finis des matériaux, éclairés par les lampes de la salle.
- Les blocs poussés franchissent un rebord de 7 cm, tombent, s’empilent et montent sur un ascenseur ; les objets portés à la main ne s’empilent pas et les collisions restent alignées sur les axes (pas d’OBB).
- Le GLB de salle n’emporte pas encore les UV ni les textures des surfaces (le pack de textures et le fichier « salle avec ses images » le font).
- Aucun playtest humain de la campagne n’a encore été mené : difficulté et durée sont à évaluer.

## Mesurer le chargement B07

Ouvrir [Benchmark](https://glloq.github.io/AGI-R/#/benchmark), sélectionner un mode de chargement puis cliquer sur **Rejouer le démarrage**. Garder le profil graphique et la résolution identiques. Exporter le JSON après le chargement du robot. Pour chaque mode, comparer trois démarrages avec cache froid et trois rechargements dans le même contexte. Relever le navigateur, le matériel et le réglage de cache utilisé.

Le premier rendu, les temps de transfert et de décodage, les octets lus et réservés, le retard de la boucle d’événements et les tâches longues permettent de comparer les démarrages. Les valeurs HTTP peuvent refléter une validation de cache. Les réservations de la file couvrent les données source. Les mesures GPU et la qualification d’anciens PC exigent des essais séparés.

Pour répéter automatiquement ces 18 essais sur un build statique déjà servi, lancer `AGI_R_CHROMIUM=/usr/bin/chromium node tools/benchmark-loading.mjs 'http://127.0.0.1:4173/AGI-R/#/benchmark'`. Le script utilise SwiftShader et écrit les échantillons JSON sur la sortie standard.
