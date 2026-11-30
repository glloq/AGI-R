# Tester le prototype Sandbox

Depuis le dépôt, lancer `npm ci` puis `npm run dev`. Ouvrir le Sandbox et choisir une scène. Le lien direct à côté du bouton de réinitialisation permet de partager la scène précise. Le panneau « Signaux en direct » montre l’état courant, et la trace liste les changements récents. Réinitialiser la scène avant de comparer deux profils. Le [panneau de validation technique](16-validation-sandbox.md) suit les objectifs et exporte la couverture.

Une exécution CI réussie fournit l’archive `agi-r-beta` dans GitHub Actions. Pour essayer ce build, extraire son contenu dans un dossier nommé `AGI-R`, lancer `python -m http.server 8000` depuis le dossier parent et ouvrir `http://localhost:8000/AGI-R/?page=sandbox`. L’archive utilise la même base statique que GitHub Pages.

Les exemples sont regroupés par famille dans des salles de présentation fermées (`scene=portes`, `logique`, `objets`, `optique`, `photo`, `lumieres`, `plateformes`). Chaque lien ci-dessous ouvre la salle de sa famille, le robot devant la station indiquée. Le menu « Station » permet d’en changer.

| Station | Lien relatif | À vérifier |
|---|---|---|
| Interrupteur et porte | `?page=sandbox&scene=switch` | Ouverture et voyant, puis fermeture |
| Module et socle | `?page=sandbox&scene=socket` | Ramassage, dépôt et retrait sans duplication |
| Réflexion et détecteur | `?page=sandbox&scene=optics` | Détection après un cran, extinction au suivant, y compris en profil économique |
| Manivelle et miroir | `?page=sandbox&scene=angle` | Rapport d’angle ×2 et retour à zéro |
| Double commande temporisée | `?page=sandbox&scene=timed` | La porte nécessite les deux sources et se referme après expiration |
| Plaque et compteur | `?page=sandbox&scene=plate` | Trois impulsions, passage sur la plaque, fermeture après franchissement |
| Mémoire | `?page=sandbox&scene=memory` | Maintien après la fin de l’impulsion, puis remise à zéro |
| Séquence | `?page=sandbox&scene=sequence` | Déverrouillage avec A → C → B |
| Somme de deux manivelles | `?page=sandbox&scene=alignment` | 0,79 rad après un cran sur une manivelle, 1,57 rad et voyant actif après un cran sur les deux |
| Terminal et indice | `?page=sandbox&scene=terminal` | Ouvrir l’indice, saisir une mauvaise réponse puis « boucle » et vérifier l’ouverture |
| Coulisse et sélecteur | `?page=sandbox&scene=slider` | Deux crans jusqu’à la butée, puis sélection de l’angle zéro |
| Projecteur et obturateur | `?page=sandbox&scene=shutter` | Le rayon allumé reste bloqué, puis atteint le détecteur après un cran |
| Minuterie et bascule | `?page=sandbox&scene=relay` | Attendre deux secondes, couper la minuterie et vérifier le maintien jusqu’au reset |
| Deux modules et deux socles | `?page=sandbox&scene=inventory` | Transporter les deux modules, puis vérifier que la porte exige les deux socles |
| Alignement du robot | `?page=sandbox&scene=facing` | Avancer vers la balise et attendre une seconde face à elle. Tourner ensuite et vérifier que la porte reste ouverte |
| Bloc poussable et plaque de poids | `?page=sandbox&scene=weight` | Pousser deux fois, contourner le bloc puis vérifier que la porte reste ouverte |
| Filtre rouge et détecteur | `?page=sandbox&scene=filter` | Insérer puis retirer le filtre et vérifier la couleur du faisceau et l’état du voyant |
| Miroir vers le plafond | `?page=sandbox&scene=vertical-light` | Incliner le miroir d’un cran, vérifier l’activation du détecteur en hauteur, puis détourner le rayon |
| Indice photographique | `?page=sandbox&scene=photo-lock` | Photographier la plaque cyan en vue robot et projeter l’image sur le lecteur orange à droite |
| Moiré en deux trames | `?page=sandbox&scene=moire` | Photographier la trame A en face, se tourner vers l’écran B à droite et projeter : le « 7 » apparaît, le saisir au terminal |
| Secret visuel en deux images | `?page=sandbox&scene=cipher` | Photographier l’image A en face, se tourner vers l’écran B à droite et projeter : le « 4 » apparaît, le saisir au terminal |
| Levier et transmission | `?page=sandbox&scene=transmission` | Parcourir les trois crans et vérifier que la porte s’ouvre aux deux passages par le cran central |

Pour signaler un problème, noter le lien de la scène, le profil graphique, les étapes suivies, le résultat attendu et la trace observée. Les mesures de performance peuvent être exportées depuis Benchmark. La qualification sur anciens PC reste ouverte.


## Mesurer le chargement B07

Ouvrir [Benchmark](https://glloq.github.io/AGI-R/#/benchmark), sélectionner un mode de chargement puis cliquer sur **Rejouer le démarrage**. Garder le profil graphique et la résolution identiques. Exporter le JSON après le chargement du robot. Pour chaque mode, comparer trois démarrages avec cache froid et trois rechargements dans le même contexte. Relever le navigateur, le matériel et le réglage de cache utilisé.

Le premier rendu, les temps de transfert et de décodage, les octets lus et réservés, le retard de la boucle d’événements et les tâches longues permettent de comparer les démarrages. Les valeurs HTTP peuvent refléter une validation de cache. Les réservations de la file couvrent les données source. Les mesures GPU et la qualification d’anciens PC exigent des essais séparés.


Pour répéter automatiquement ces 18 essais sur un build statique déjà servi, lancer `AGI_R_CHROMIUM=/usr/bin/chromium node tools/benchmark-loading.mjs 'http://127.0.0.1:4173/AGI-R/#/benchmark'`. Le script utilise SwiftShader et écrit les échantillons JSON sur la sortie standard.
