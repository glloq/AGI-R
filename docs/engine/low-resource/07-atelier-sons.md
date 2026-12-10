# Atelier Sons — repérage et préécoute

Dans AGI-R Lab, passez en édition et choisissez **Sons** dans la barre des ateliers. Un lien `studio/?page=studio&scene=noir&atelier=sons` ouvre directement l’atelier sur la scène Noir.

La bibliothèque à gauche joue les cues intégrés. Choisissez un repère ♪ sur le plan, ou une source dans la liste de droite, pour afficher dans **Préécoute** les sons associés à son signal. Le sélecteur au-dessus du plan permet de changer d’étage quand le niveau en possède plusieurs. Le volume de préécoute vaut uniquement pour l’écoute dans cet atelier. **Arrêter** coupe les sons en cours. Passer à un autre atelier ferme aussi la préécoute.

Le Plan sonore réutilise la projection, les étages et le rendu canvas du plan de construction. Il utilise l’emprise de la salle pour les anciens niveaux dépourvus de plan. La sélection est celle de l’éditeur de salle. La préécoute reprend le lecteur de jeu et le réglage de son global. Le module d’interface est importé à l’ouverture de l’atelier.

Cette version montre les sources que le moteur sonorise sur changement de signal. Les cues d’action, d’animation et de terminal restent utilisables via leurs parcours habituels. La création, l’affectation des profils, le glisser-déposer, les portées et l’écoute spatiale restent à implémenter. Voir [l’audit et les premières mesures](06-audit-atelier-sons.md) et [l’ADR de lecture](../../adr/0156-lecture-audio-evenementielle.md).
