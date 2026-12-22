# Banc de relais · G2

Branche codex/arc-relais sur #419 (f2203437). [Captures Chromium](../assets/arc-relais). Le catalogue passe de 26 à 27 jeux modernes, répartis en 6 / 8 / 11 / 2. Les 18 titres historiques gardent leur catalogue. Aucun changement de modèle.

R-01 doit satisfaire quatre scénarios de commande. Chaque contact NO transmet un 1, chaque NF un 0. Deux contacts voisins pilotent une sortie ET ou OU. Un réglage intermédiaire peut affecter deux sorties. Le joueur compare les chiffres réels et demandés, sans chrono. Seule une validation incorrecte coûte un essai.

Chaque colonne voisine voit les quatre couples de bits une fois. Sur la ligne où ET vaut 1, les deux contacts passent. Sur celle où OU vaut 0, les deux bloquent. Cela fixe chaque polarité. La graine choisit une configuration distincte du départ. Les six difficultés vont de deux à sept contacts. Le solveur des tests énumère indépendamment jusqu’à 128 réglages.

1. Ouvrir une borne historique dans Construire, Outils, Mini-jeux. Proposer G2 puis Banc de relais. Régler les essais à cinq et essayer au toucher avant confirmation. Vérifier les chiffres de chaque sortie puis valider et fermer avec Échap.
2. Appliquer, exporter la salle, recharger le JSON. Vérifier les essais et la difficulté puis Jouer ici avec les flèches, Espace et Entrée. Les deux victoires de la fiche laissent les records intacts.
3. En jeu, ouvrir une borne G2 avec Tuyaux et Banc de relais. Choisir le banc, résoudre, valider et fermer. Vérifier le signal du terminal, le record et la reprise du monde.

Vitest couvre 768 tableaux, leur déterminisme, leur solution unique et les états de victoire et de défaite. Les deux parcours Chromium locaux passent avec délais de diagnostic étendus après une expiration au chargement de salle côté joueur. Les seuils du dépôt sont inchangés. Parcours navigateur en Moyen et Maître, pas de qualification sur PC ancien. Les mesures de boucle et de poids figurent dans docs/couts/jeu-interface.md.
