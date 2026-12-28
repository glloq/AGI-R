# 21 — Profil graphique d'un premier lancement

État : **implémenté et testé** (unitaire et navigateur) ; seuils réglés en rendu logiciel, **non qualifiés sur matériel**. Décision : [ADR 0055](../adr/0055-profil-graphique-initial.md). Répond au point M2 de [docs/32](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/32-audit-chargement.md) et au point V4 de [17](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/engine/17-decisions-limites-feuille-de-route.md).

## 1. Ce que cela fait

Avant ce lot, le Player ouvrait toujours en « Normal », et oubliait le choix du joueur à chaque visite. Un ancien PC passait donc ses premières minutes sous la cadence, jusqu'à ce que le joueur trouve les Réglages.

Le profil d'une visite du **Player** est maintenant, dans cet ordre :

1. **le choix du joueur**, s'il en a fait un dans les Réglages : gardé par le navigateur, sans limite de durée ;
2. sinon **« Économique » si le navigateur annonce un rendu logiciel** (nom du moteur de rendu : SwiftShader, llvmpipe, « software ») : aucune carte graphique ne dessine, « Normal » n'a aucune chance ;
3. sinon **« Normal », observé pendant que les premières images se dessinent** : si la machine reste sous la cadence, le Player passe une fois en « Économique » et garde ce choix une semaine, pour une vue de cette taille.

Dans les cas 2 et 3, la barre du jeu le dit : « Profil Économique choisi pour cette machine (Réglages pour le changer) ». La phrase disparaît dès que le joueur choisit lui-même.

Le **Lab** ne choisit jamais à la place de l'auteur : il ouvre en « Normal », ou sur le profil que l'auteur ou le joueur a choisi lui-même. Un choix automatique fait dans le Player n'y est pas repris (un auteur qui règle une scène doit voir le profil par défaut tant qu'il n'a rien demandé).

Le profil graphique ne touche ni à la simulation ni à ce qu'une énigme lit : aucun changement du monde, du rejeu ni des empreintes.

## 2. La mesure

`ProfileAdvisor` (`src/core/profile-advisor.ts`, pur : ni DOM, ni stockage, ni moteur de rendu) reçoit l'intervalle entre deux images **dessinées**, comme le régulateur de résolution, par l'option `onInterval` de la session.

| Réglage | Valeur | Rôle |
|---|---|---|
| `settle` | 1 500 ms | Dessin ignoré au départ : les premières images paient shaders et tampons |
| `window` | 5 000 ms | Durée de dessin jugée d'un coup |
| `tolerance` | 0,9 | Une image est « lente » si son intervalle dépasse celui de 90 % de la cadence visée (55,6 ms pour 20 images par seconde) |
| `slowShare` | 0,75 | Part de la fenêtre passée en images lentes qui déclenche le conseil |
| `windows` | 3 | Fenêtres jugées avant de conclure que la machine tient le profil |
| pause | 1 500 ms | Au-delà, l'intervalle est un arrêt (onglet caché, chargement, repos), jamais compté |

- **Seules les images dessinées comptent.** La boucle ne dessine pas au repos : la mesure avance quand le robot bouge ou que la vue change, pas à l'horloge. Un joueur immobile n'est pas jugé.
- **Un seul verdict par visite.** Après un conseil, ou après trois fenêtres tenues, l'observateur s'arrête : une salle lourde rencontrée plus tard n'est pas un verdict de premier lancement.
- **Jamais contre un réglage du joueur.** Rien n'est jugé si le joueur a choisi un profil.
- **Après la résolution adaptative** ([ADR 0135](../adr/0135-style-bd-nettete-ombres-aplats.md)). Elle est activée par défaut et règle d'abord le coût en pixels : le profil n'est jugé qu'une fois la résolution à son plancher (ou coupée par le joueur, ou interdite par le niveau). Les deux régulateurs ne se répondent pas : le plancher ne descend plus, et le conseil n'est donné qu'une fois.
- Le changement de profil s'applique après l'image en cours.

## 3. Ce que le navigateur garde

Clé `agi-r-graphics-profile` du stockage local, une ligne JSON versionnée :

```json
{ "version": 1, "profile": "eco", "source": "auto-measured", "at": 1796256000000, "pixels": 2073600 }
```

| Champ | Valeurs | Règle |
|---|---|---|
| `profile` | `eco`, `normal`, `fluid` | Identifiants inchangés (« Qualité » reste `fluid`) |
| `source` | `manual`, `auto-measured` | `manual` n'expire pas ; le choix d'un rendu logiciel n'est pas gardé (il se redécide à chaque visite, sans mesure) |
| `at` | millisecondes | Un choix mesuré est oublié après **7 jours** (docs/14), ou si l'horloge a reculé |
| `pixels` | entier, choix mesuré seulement | Pixels de la vue à pleine résolution lors de la mesure ; le choix est oublié sur une vue **1,5 fois plus petite ou davantage** (docs/14 : « changement notable de résolution ») |

- Aucune empreinte matérielle : ni nom de carte, ni agent du navigateur.
- Une valeur illisible, d'une autre version ou d'un profil inconnu vaut « aucun choix ».
- Stockage refusé : le choix vaut pour la page ouverte seulement.
- Une vue plus grande ne remet pas le choix en cause : la même machine n'y sera pas plus rapide.

## 4. Fichiers

| Fichier | Rôle |
|---|---|
| `src/core/profile-advisor.ts` | Observateur, enregistrement gardé, profil de départ |
| `src/apps/layout.ts` | `graphicsProfile()` : lecture et écriture du stockage local |
| `src/apps/session.ts` | Option `onInterval` : l'intervalle de chaque image dessinée, une fois la salle jouable |
| `src/apps/play.ts` | Profil de départ, observation, phrase de la barre, choix du joueur gardé |
| `src/apps/lab.ts` | Reprise du seul choix manuel |
| `tests/profile-advisor.test.ts` | 8 tests unitaires |
| `tests/e2e/profile.spec.ts` | 2 tests navigateur |
| `tools/engine-audit/first-launch.mjs` | Mesure d'un premier lancement du Player |

## 5. Mesures

`npm run build && AGI_R_CHROMIUM=/opt/pw-browsers/chromium node tools/engine-audit/first-launch.mjs profil-initial` — Player, première salle, le robot tourne sur place 24 s. Chromium sans tête, SwiftShader : **NON QUALIFIÉ**. Données : `data/first-launch-profil-initial.json`.

| Vue | Visite | Profil de départ | Images/s au départ | Profil à la fin | Images/s à la fin | Bascule |
|---|---|---|---|---|---|---|
| 1280×720 | « Normal » imposé (comportement d'avant) | Normal | 19,59 | Normal | 19,67 | — |
| 1280×720 | sans choix, rendu logiciel annoncé | Économique | 19,98 | Économique | 20,02 | — |
| 1280×720 | sans choix, carte annoncée | Normal | 19,36 | Normal | 18,75 | aucune : la cadence est tenue |
| 1920×1080 | « Normal » imposé (comportement d'avant) | Normal | 12,82 | Normal | 12,91 | — |
| 1920×1080 | sans choix, rendu logiciel annoncé | Économique | 19,98 | Économique | 19,97 | — |
| 1920×1080 | sans choix, carte annoncée | Normal | 12,04 | Économique | 20,02 | entre 6,3 et 7,3 s (relevé chaque seconde) |

Tableau : passe faite sur la construction finale. Une première passe, avant la règle de taille de vue, donnait 13,50 et 14,43 images par seconde en « Normal » 1920×1080, 19,85 à 19,96 en 1280×720, et la même bascule : l'écart entre passes (≈ 10 %) est le bruit de la machine d'essai.

Lecture :

- En 1920×1080, la première visite passe de **12,8–13,5 à 20,0 images par seconde** (+48 à +56 %), immédiatement quand le rendu logiciel est annoncé, après environ 7 s de dessin sinon (1,5 s ignorée, puis une fenêtre de 5 s ; l'outil relève le profil chaque seconde).
- En 1280×720, la machine d'essai tient « Normal » (18,8 à 20,0 images par seconde, au-dessus du seuil de 18) : rien n'est changé, aucun conseil, l'observateur s'arrête après trois fenêtres. C'est aussi le cas le plus proche du seuil : une machine un peu plus lente basculerait.
- La troisième visite annonce le nom d'une carte intégrée réelle au lieu de SwiftShader ; le dessin reste logiciel. Elle montre le mécanisme et son délai, pas le gain sur cette carte.
- Poids : `play` 36,89 → 37,69 kB (+0,80 kB ; gzip 11,12 kB) ; `session` 232,66 → 232,72 kB.
- Simulation : non concernée (aucun fichier de `src/runtime` ni de `src/content` modifié).

## 6. Tests

- `tests/profile-advisor.test.ts` : cadence tenue → aucun conseil, puis plus d'observation ; 13 images par seconde → un seul conseil, après l'attente et une fenêtre ; démarrage, pauses, à-coups isolés ignorés ; jugement par rapport à la cadence visée (30 en Qualité) ; une moitié de fenêtre lente ne suffit pas ; expiration, horloge reculée et valeurs illisibles ; taille de la vue ; profil de départ.
- `tests/e2e/profile.spec.ts` :
  1. Player en rendu logiciel : « Économique » dès l'ouverture, annoncé, vue dessinée à 0,65 ; le choix « Normal » du joueur s'applique, fait disparaître la phrase, tient au rechargement ; le Lab le reprend.
  2. Player avec une carte annoncée, vue 1280×720, chaque image retenue 80 ms par le test une fois la salle jouable : « Normal » d'abord, « Économique » une fois la mesure faite, gardé au rechargement, oublié en 800×450. Le ralentissement est imposé par le test : la première version comptait sur la lenteur du rendu logiciel en 1920×1080, vraie dans le conteneur de développement (13 images par seconde) et fausse sur le runner de la CI, où le test a échoué à chaque passage jusqu'à cette correction.

## 7. Écarts avec la proposition M2 et limites

- **Pas de retour automatique vers « Normal ».** M2 proposait de démarrer en « Économique » puis de monter. « Économique » plafonne à 20 images par seconde : la cadence seule ne dit pas s'il reste de la marge, il faudrait le temps de rendu de la carte, que le navigateur ne donne pas de façon fiable (`data-gpu-timer`, extension souvent absente). Le lot fait donc l'inverse : partir de « Normal » et descendre une fois. Le choix mesuré s'efface seul après 7 jours ou sur une vue plus petite.
- **Le classement « machine modeste » du chargement n'est pas utilisé** : docs/14 sépare profil de chargement et profil graphique (une connexion lente n'est pas une carte lente).
- **Le nom du moteur de rendu peut être masqué** par le navigateur : la règle du rendu logiciel ne s'applique alors pas, la mesure prend le relais.
- **Seuils non qualifiés** : fenêtre, tolérance et part lente sont réglés sur un rendu logiciel. Sur HD 4400 / HD 520, à vérifier : pas de bascule à tort sur une machine qui tient 18 à 20 images par seconde par à-coups, bascule effective sur une machine à 12–15.
- **Jamais vers « Qualité »**, et un joueur qui choisit « Qualité » sur une machine lente n'est pas corrigé : son choix prime.
- **Une première salle très légère** peut tenir « Normal » trois fenêtres de suite ; une salle lourde rencontrée ensuite ne déclenche plus rien pendant cette visite. La visite suivante observe de nouveau.
- **Le Lab ne mesure pas** : un auteur sur un ancien PC choisit son profil lui-même.
