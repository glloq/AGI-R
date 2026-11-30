# ADR 0012 — Salles de présentation fermées et regroupées par famille

Date : 2026-11-30. Statut : accepté.

## Contexte

Le Studio proposait 34 scènes, dont 20 sans plafond et 14 avec des cloisons d’1 m de haut percées d’une porte, dans des pièces de 2,40 m. Ces exemples donnaient une mauvaise image des salles du jeu, qui sont fermées. La demande : retirer ces anciens exemples et regrouper ceux d’une même famille dans quelques salles de présentation fermées, sans aucun mur à mi-hauteur.

## Décision

1. **Réutiliser les montages testés au lieu de les réécrire** : un constructeur générique reprend chaque montage sans son ancienne enveloppe. Il entoure la porte d’une cellule (côtés et façade pleine hauteur, linteau), le reste du montage restant dans le hall, ou place le montage sans porte dans une baie (murs pleine hauteur, ouverte sur le hall). Il ne change ni les mécanismes ni les liaisons, seulement les positions (translation) et les identifiants (préfixe de station).
2. **Une famille par salle** (au plus 12 m de large) : portes et commandes, mémoire et logique, objets et console, rayons et filtres, photo et secrets visuels, lumières et marquages, plateformes et ascenseurs. Les baies séparées par des murs pleine hauteur empêchent qu’un rayon ou une lampe atteigne la station voisine. Un test le vérifie : les signaux de chaque station sont identiques à ceux du montage seul, au départ et après 3 s.
3. **Liens conservés** : les anciennes clés de scène deviennent des stations. Elles ouvrent la salle de la famille, le robot devant la station, à son départ d’origine.
4. **Règle vérifiée automatiquement** : chaque salle a un plafond, et aucun mur posé au sol ne s’arrête sous le plafond. Les salles de la campagne sont fermées par une étape de contenu explicite (`closeRoom`), sans logique propre à une salle dans le moteur.

## Conséquences

Le Studio passe à 11 scènes. Les fichiers des anciens montages restent comme sources des stations et comme montages de référence des tests de mécanique. Une nouvelle mécanique s’ajoute comme station d’une famille ; si la salle dépasse 12 m, la famille se divise en deux salles. Restent à faire : la décoration des cellules et un essai de navigation avec un joueur.
