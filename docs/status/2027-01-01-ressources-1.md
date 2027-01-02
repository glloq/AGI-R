# RESSOURCES-1 : un jeu plus léger, un outil Conduits plus fluide

- **Demande** (greg) : améliorer l'utilisation des ressources côté Lab et côté joueur.
- **Mesuré d'abord** : poids, ouverture, mémoire et gestes du Lab. Pas de fuite de mémoire, pas de régression à l'ouverture ([docs/236](../236-passe-optimisation-jeu-et-lab.md) § 5).
- **Joueur** : 451,3 → **446 ko** au démarrage. Les aides dessinées par le Lab (cadres, flèches, poignées) ne partent plus avec le jeu. L'image ne change pas.
- **Lab** : avec l'outil Conduits, chaque mouvement de souris demande deux fois moins de calcul (6 → 2,9 ms). Les autres outils du plan lisent aussi le plan une seule fois.
- **Limite** : mesures en rendu logiciel, rien sur le PC de greg.
- **À tester en direct** : tracer puis modifier un conduit dans Complexe ; déplacer et tourner un objet avec les flèches ; lancer Complexe.
