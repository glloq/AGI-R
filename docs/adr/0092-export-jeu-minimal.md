# ADR 0092 — « Exporter pour le jeu » n'écrit que ce que le niveau utilise

Date : 2026-12-06. Statut : accepté, implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel.

## Contexte

L'export pour le jeu retirait seulement les données d'édition des terminaux (scénarios de test, place et note des nœuds). Il écrivait le reste tel que l'éditeur le garde : valeurs par défaut remplies par le schéma, mémoires, mouvements, clips et caméras laissés par l'auteur sans usage, note de l'auteur sur les objectifs, dossier de bibliothèque des clips, bruit de calcul des positions (`0.9000000000000004`). Les textures et modèles importés étaient déjà limités à ceux que la salle utilise (ADR 0091). Tout ce qui ne sert pas pèse au téléchargement et à la lecture du niveau.

## Décision

`gameLevel` (`src/content/game-export.ts`, pur) produit la salle du fichier pour le jeu en quatre passes :

1. **Données d'édition retirées** : scénarios de test et place et note des nœuds de dialogue (comme avant), note de l'auteur sur les objectifs (« jamais évaluée »), dossier de bibliothèque des clips.
2. **Ce que rien ne nomme est retiré** : une mémoire, un mouvement enregistré, une caméra ou un clip (sauf `autoplay`) dont l'identifiant n'apparaît nulle part ailleurs dans le niveau, ni dans ce qui est gardé (point fixe : un clip lancé par un clip gardé reste). Les identifiants sont des noms stables, lus seulement par nom ; une coïncidence de texte ne fait que garder un élément de trop, jamais en retirer un utile.
3. **Les valeurs par défaut ne sont pas écrites** : le parcours suit le schéma (défauts, objets, listes, unions dans l'ordre où le parseur les essaie) ; le schéma les remet à la lecture.
4. **Bruit de calcul arrondi** à 12 chiffres significatifs (écart au plus 1e-9 de la valeur).

Les passes 3 et 4 sont **vérifiées, jamais supposées** : relu par le schéma, le résultat doit redonner la même salle (à 1e-9 près pour la passe 4) ; sinon la passe n'est pas appliquée. Le message d'export donne la taille obtenue et ce qui a été retiré. Le fichier reste un JSON de salle versionné (ou le paquet de l'ADR 0091 quand il porte des ressources importées), validé à l'ouverture comme tout niveau.

## Options écartées

- **Retirer des objets ou des liaisons « inutiles »** : un objet se voit ou bloque même sans signal ; une liaison vers un objet existant peut servir. Seules les listes nommées et purement logiques sont élaguées.
- **Alléger le plan d'étage** : le moteur en lit les pièces (masque de lumière) et les lampes ; le gain (≈ 7 % du plus grand niveau) ne justifie pas un second format.
- **Compression binaire ou minification des noms de clés** : le fichier doit rester un JSON lisible, validé par le même schéma que l'éditeur ; la compression du transport (gzip) s'en charge déjà.

## Conséquences

- Mesures sur les 46 scènes du catalogue (Node 22, machine de développement) : 549 223 → 496 409 caractères (−10 %) ; Réveil −7 %, Bureaux −7 %, Terminaux −24 %, ANIM-07 −10 %. Les démos n'ont rien d'inutilisé : le gain y vient des défauts et du bruit ; un niveau d'auteur avec des restes gagne davantage. Calcul à l'export : 12 à 25 ms (médiane) sur les plus grandes salles, une fois par clic.
- `tests/game-export.test.ts` : chaque scène du catalogue se relit à l'identique, en plus petit, et un second export ne retire plus rien ; éléments inutilisés retirés, éléments cités ou lancés au démarrage gardés.
- Prochain ADR libre : 0093 (ADR 0093 : deuxième passe — noms jamais vus, plan réduit, logique qui ne tourne jamais).
