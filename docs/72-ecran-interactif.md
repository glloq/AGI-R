# 72 — Écran interactif (CO-10) : étude du besoin

Date : 2026-12-10. Demande de greg : « objet à écran interactif, écran qui parle avec le smiley du terminal » (feuille de route docs/67, CO-10). Étude seulement, **rien n'est codé avant sa validation**. Questions numérotées à partir de 100.

## 1. Le besoin

Un objet du décor (écran mural, moniteur de bureau, borne, écran de machine) qui :
- montre le **visage animé** d'AGI-R (le moteur TF-1/TF-2 du terminal) ;
- **parle** au robot : une suite de répliques courtes, chacune avec son expression ;
- peut **poser une question** et laisser choisir une réponse, dont le choix pilote la salle (porte, lumière, haut-parleur…).

Usages visés : guide qui accueille et donne un indice, gardien qui demande un mot de passe à choix, PNJ d'ambiance (« Je surveille le couloir B depuis 812 jours »), écran qui commente ce qui se passe (« Porte ouverte ! » quand un signal arrive), fausse piste.

Règle à garder : **un seul terminal par niveau** (docs/48). L'écran interactif n'est donc pas un second terminal : pas de saisie de texte libre, pas de Ghost Protocol, pas de page « Terminaux ».

## 2. Ce qui existe déjà

| Brique | Ce qu'elle fait | Ce qui manque pour CO-10 |
|---|---|---|
| `ai-console` | visage, disquettes, `greeting` (1 phrase) | une seule phrase, pas de dialogue ni de choix |
| `terminal` | question + réponses tapées au clavier | unique par niveau, saisie libre |
| `speaker` | annonce + sous-titre, déclenchée par un signal | pas de visage, pas de choix |
| `screen-text` (CO-2) | texte fixe sur un écran | ni visage ni interaction |
| `selector`, `step-button`, `keypad` | choix ou code, sortie nombre/signal | pas de texte ni de visage |
| Visage animé (TF-1/TF-2, docs/71) | 41 visages, 27 gestes, chargé à la demande (2 ko gz), 5 images/s pendant un mouvement, rien au repos | prévu pour un écran ; à borner pour plusieurs |
| Sous-titres des annonces | bandeau en bas de l'écran du joueur | réutilisable tel quel pour les répliques |

Conclusion : tout est là sauf **une mécanique qui enchaîne des répliques et des choix**. C'est un petit ajout, pas un nouveau moteur.

## 3. Proposition

### 3.1 Une mécanique « Écran qui parle » (`talk-screen`)

- **Répliques** : 1 à 12, chacune = texte (≤ 120 car.) + visage + geste facultatif.
- **Déclenchement** : sur E (par défaut) ou à l'approche (≤ 1,5 m), une fois ou à chaque fois.
- **Choix** (facultatif) : 2 à 4 réponses sous la dernière réplique, choisies au clavier (↑ ↓ ou 1–4, E pour valider) ; chaque réponse peut avoir sa réplique de suite.
- **Réaction à un signal** : une réplique dite quand une entrée s'allume (« Merci, la porte est ouverte »).
- **Sorties** : « a tout dit » (oui/non) et « choix » (numéro 1–4, 0 avant), branchables dans Automatiser comme un sélecteur.
- **Mémoire** : l'écran se souvient du choix ; E le fait redire.

### 3.2 Affichage

- Le **visage** sur l'écran 3D de l'objet (même peintre que le terminal, canvas réduit 128 × 96).
- Le **texte** dans le bandeau de sous-titres existant (lisible à toute distance et en mode compact), avec le nom de l'écran.
- Les **choix** dans une petite liste au-dessus du bandeau, seulement pendant la question.

### 3.3 Coût (cible : PC modeste, 20 FPS)

- Aucun draw call de plus : l'écran est une texture sur le modèle, comme la console.
- Visage animé seulement pour les écrans **visibles et à moins de ~6 m**, au plus **3 à la fois** ; les autres gardent leur dernière image (0 calcul).
- Poids : mécanique + liste de choix ≈ 1,5 à 2 ko gz dans le jeu ; visage déjà chargé à la demande.
- Une texture de 128 × 96 par écran (48 Kio de mémoire graphique).

### 3.4 Dans le Lab

- Rail de Tracés › « Écrans et machines » : modèle « Écran qui parle » (moniteur, écran mural, borne).
- Inspecteur › Fonctionnement : liste des répliques (texte + vignette du visage choisie en images), choix et leurs suites, aperçu animé dans l'inspecteur.
- Automatiser : sorties « a tout dit » et « choix », entrée « réagir à ».

### 3.5 Schéma

Nouvelle mécanique, version suivante libre (v86 au moment d'écrire), migration identité.

## 4. Lots proposés

- **CO-10a** : mécanique, répliques sur E, visage sur l'écran, sous-titres, sortie « a tout dit », limite d'écrans animés. Tests unitaires + 1 test navigateur.
- **CO-10b** : édition (rail, inspecteur en images, aperçu).
- **CO-10c** : choix (2–4), sortie « choix », mémoire, réplique sur signal.

## 5. Questions (réponds par numéro)

- **100. Portée** — A : écran qui parle seulement ; **B : parle + choix à 2–4 réponses (recommandé)** ; C : B + code chiffré (doublon du digicode).
- **101. Déclenchement** — **sur E (recommandé), avec option « à l'approche » pour un accueil** ; ou toujours à l'approche.
- **102. Où s'affiche le texte** — **visage sur l'écran 3D + texte en sous-titre (recommandé)** ; ou tout sur l'écran 3D (plus immersif, illisible de loin).
- **103. Son** — **petits bips à chaque réplique, coupables (recommandé)** ; ou silence.
- **104. Écrans animés à la fois** — **3 au plus, les autres figés (recommandé)** ; ou tous (plus cher).
- **105. Couleur de l'écran** — **3 teintes au choix : vert phosphore, ambre, bleu (recommandé)** ; ou toujours celle du terminal.
- **106. Mémoire du choix** — **l'écran retient la réponse, E la fait redire (recommandé)** ; ou il repose la question à chaque fois.
- **107. Modèles** — **moniteur de bureau, écran mural, borne sur pied (recommandé)** ; en plus, d'autres modèles du kit (écran de visioconférence, mur d'écrans) ?
