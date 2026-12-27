# JOINTS-1 (docs/201 § 7)

**+2,0 ko gz** au chargement initial du jeu, mesurés contre CHIEN-1 (431,9 ko contre 429,9).

- **Quoi** : les articulations de 33 modèles du kit (pièce, axe, course) et leurs noms, dans le schéma du niveau.
- **Pourquoi pas à la demande** : une animation peut viser l'articulation d'une machine ; le schéma valide tout niveau avant d'en charger les parties, il doit donc savoir lesquelles existent.
- **À la demande** : ce qui bouge les pièces (`rendering/kit/joint-drive.ts`) et le bras orange (lot de décor 42, sorti du lot 4), seulement dans un niveau qui en pose un.
