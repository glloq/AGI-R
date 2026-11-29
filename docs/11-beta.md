# Tester la bêta du laboratoire

Depuis le dépôt, lancer `npm ci` puis `npm run dev`. Ouvrir le Lab et choisir une scène. Le lien direct à côté du bouton de réinitialisation permet de partager la scène précise. Le panneau « Signaux en direct » montre l’état courant, et la trace liste les changements récents. Réinitialiser la scène avant de comparer deux profils.

Une exécution CI réussie fournit l’archive `agi-r-beta` dans GitHub Actions. Pour essayer ce build, extraire son contenu dans un dossier nommé `AGI-R`, lancer `python -m http.server 8000` depuis le dossier parent et ouvrir `http://localhost:8000/AGI-R/#/lab`. L’archive utilise la même base statique que GitHub Pages.

| Scène | Lien relatif | À vérifier |
|---|---|---|
| Interrupteur et porte | `#/lab?scene=switch` | Ouverture et voyant, puis fermeture |
| Module et socle | `#/lab?scene=socket` | Ramassage, dépôt et retrait sans duplication |
| Réflexion et détecteur | `#/lab?scene=optics` | Détection après un cran, extinction au suivant, y compris en profil économique |
| Manivelle et miroir | `#/lab?scene=angle` | Rapport d’angle ×2 et retour à zéro |
| Double commande temporisée | `#/lab?scene=timed` | La porte nécessite les deux sources et se referme après expiration |
| Plaque et compteur | `#/lab?scene=plate` | Trois impulsions, passage sur la plaque, fermeture après franchissement |
| Mémoire | `#/lab?scene=memory` | Maintien après la fin de l’impulsion, puis remise à zéro |
| Séquence | `#/lab?scene=sequence` | Déverrouillage avec A → C → B |
| Somme de deux manivelles | `#/lab?scene=alignment` | 0,79 rad après un cran sur une manivelle, 1,57 rad et voyant actif après un cran sur les deux |
| Terminal et indice | `#/lab?scene=terminal` | Ouvrir l’indice, saisir une mauvaise réponse puis « boucle » et vérifier l’ouverture |
| Coulisse et sélecteur | `#/lab?scene=slider` | Deux crans jusqu’à la butée, puis sélection de l’angle zéro |
| Projecteur et obturateur | `#/lab?scene=shutter` | Le rayon allumé reste bloqué, puis atteint le détecteur après un cran |
| Minuterie et bascule | `#/lab?scene=relay` | Attendre deux secondes, couper la minuterie et vérifier le maintien jusqu’au reset |
| Deux modules et deux socles | `#/lab?scene=inventory` | Transporter les deux modules, puis vérifier que la porte exige les deux socles |
| Alignement du robot | `#/lab?scene=facing` | Avancer vers la balise et attendre une seconde face à elle. Tourner ensuite et vérifier que la porte reste ouverte |
| Bloc poussable et plaque de poids | `#/lab?scene=weight` | Pousser deux fois, contourner le bloc puis vérifier que la porte reste ouverte |
| Filtre rouge et détecteur | `#/lab?scene=filter` | Insérer puis retirer le filtre et vérifier la couleur du faisceau et l’état du voyant |
| Miroir vers le plafond | `#/lab?scene=vertical-light` | Incliner le miroir d’un cran, vérifier l’activation du détecteur en hauteur, puis détourner le rayon |
| Indice photographique | `#/lab?scene=photo-lock` | Photographier la plaque cyan en vue robot et projeter l’image sur le lecteur orange à droite |
| Photo et moiré | `#/lab?scene=moire` | Photographier la plaque, régler la molette puis projeter sur le lecteur pour observer les grilles superposées |
| Chiffre masqué | `#/lab?scene=cipher` | Photographier la plaque, superposer les trames du lecteur au bon angle puis saisir le chiffre au terminal |
| Levier et transmission | `#/lab?scene=transmission` | Parcourir les trois crans et vérifier que la porte s’ouvre aux deux passages par le cran central |

Pour signaler un problème, noter le lien de la scène, le profil graphique, les étapes suivies, le résultat attendu et la trace observée. Les mesures de performance peuvent être exportées depuis Benchmark. La qualification sur anciens PC reste ouverte.
