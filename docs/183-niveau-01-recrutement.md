# 183 — Niveau 01, « Recrutement Z Industries »

Demande de greg (2026-12-24) : le premier vrai niveau. R-01 se réveille dans une capsule de stockage, ZIA le prend pour un candidat et lui fait passer trois tests. Décision technique : [ADR 0255](adr/0255-mode-a-debloquer-et-bloc-remis-en-place.md).

**Où** : `/AGI-R/Lab/niveau-1`, ou « Charger » dans le Lab. La racine du site garde N1 tant que greg n'a pas joué et validé.

## Les pièces

| Pièce | Fichier (`src/content/maps/niveau-1/`) | Ce qui s'y passe |
| --- | --- | --- |
| 00 Stockage | `00-stockage.ts` | La réserve des candidats : 35 capsules R-02 à R-36 sur leurs étagères, toutes ouvertes et vides (greg, 2 janvier 2027). Seule celle de R-01 sert encore. R-01 lève la tête tout seul pendant que la porte s'ouvre (`raiseHead`). Batterie qui se remplit depuis 50 %, sortie basse. Pas de réseau, donc pas de ZIA. |
| 01 Accueil | `01-accueil.ts` | Le hall de l'entreprise : les visiteurs entrent par un sas vitré (pièce `sas`, côté nord), trouvent la banque d'accueil, puis l'attente sur son tapis. La porte du hall s'ouvre, celles de la rue jamais. Derrière la banque, l'employé du mois encadré (photo, plaque, plante verte). Côté robots, chargeurs universels et stand « force robotique ». Entretien au téléphone par choix, disquette « Hauteur de vue » : la tête relevée se débloque et ouvre les tests. |
| 02 Tri | `02-formes.ts` | Une grande table de jeu d'enfant : trois trous, trois pièces à pousser dedans. La pièce ne tombe que si R-01 est derrière la ligne. Tout dans le trou carré = réussi. Rangées par forme = ZIA recommence. |
| 03 Mobilité | `03-mobilite.ts` | Le saut est donné à l'entrée. 43 étapes (`COURSE`) jusqu'à 10,3 m, en sept parties, avec six points de reprise. La pièce mesure 18 × 18 m, 12,6 m de haut. Le dernier palier cède une seule fois. La sortie est une porte battante, à pousser. |
| 04 Direction | `04-observation.ts` | La porte se ferme. Sur le rond, l'estrade tourne R-01 vers l'écran de Rouge, puis monte pendant que les projecteurs s'allument ; un plan de caméra (`vue-rouge`) montre les deux. Suivent une musique tendue très basse, puis sa question au téléphone, en texte libre. Elle presse tant que rien n'est écrit. |
| 05 Cérémonie, cagibi | `05-fete.ts` | L'ancienne salle des fêtes devenue débarras. Scores projetés au mur du fond, fête coupée net, phrases selon le temps mis. Dans le cagibi, CLERK tient la trappe du conduit qui finit le niveau. |

## L'habillage

Demande de greg (2026-12-25) : « chercher à mieux habiller le niveau 1 ». Une identité par pièce, écrite dans
`06-habillage.ts` (décor seul, aucune logique) avec les aides de `surfaces.ts` (habillages de mur, sols posés, bandes, LED).

| Pièce | Identité |
| --- | --- |
| Stockage | Sombre : un hublot de secours montre juste assez les capsules vides ; quai de livraison, table d'emballage, sortie basse dessinée en vert |
| Accueil | Deux époques : granito, lambris usé, banque, fenêtres et salon au nord ; panneaux neufs, sol en résine et LED bleues au sud |
| Test 1 | Salle de jeux pour tout-petits : murs crème et bleu, formes géantes, anneaux, boulier, tapis en mousse, mobile |
| Test 2 | Gymnase : parquet, murs rembourrés, repères de hauteur tous les 2 m, jusqu'à 10 m, fosse, espalier, bannières |
| Test 3 | Tribunal : boiseries, papier peint rouge, rideaux, table vide sous l'écran de Rouge, plaques JURÉ 1 à 3 et présentoirs (absent, excusé, en attente de sélection), affiches de chefs et d'industrie en face, anneau rouge de l'estrade |
| Fête | Huit rayonnages pleins en ligne contre les murs ; devant eux, neuf tas de cartons et de bazar qui prennent plus du tiers du sol (testé) ; tapis rouge libre, petite table, guirlandes lumineuses, rideaux de scène, gâteau, cadeaux, photos des fêtes passées |

Ce qui brille est un tracé `glow`, qui n'éclaire rien et ne coûte pas de lampe. La porte de la fête est en bois et non plus
vitrée : fermée, elle cache la pièce suivante, qui n'est donc plus dessinée. Le niveau approche des 800 objets
permis : ajouter encore du décor demande d'en retirer.

## Règles données par greg

- Camisole de stagiaire portée tout le niveau (`trainee`) : rien ne se fait avec les mains.
- Seules ZIA et Rouge parlent, Rouge à partir du test 3.
- Pas de code à 4 chiffres. Le test 3 est une question dont la réponse est sur une affiche de l'accueil (« Employé du mois : la plante verte »). Rien ne le signale au joueur.
- Mauvaise réponse : Rouge critique la mémoire du robot, avec une phrase différente à chaque fois. ZIA dit que la réponse est à l'accueil. La porte reste fermée environ 3 minutes, comptées depuis la dernière réponse, puis la salle des sauts est rendue. L'estrade reste en haut tant que R-01 est dessus ; ZIA n'annonce le délai qu'après 25 s sans réponse (`QUIET`), et ne rend la salle qu'une fois R-01 descendu (greg, 27 décembre 2026). Son entrée reste fermée.
- Relire l'affiche demande de recommencer le niveau. ZIA le sait (condition « Le joueur… parties commencées ») : pas d'entretien, attentes réduites, et félicitations pour la rapidité à la fin.

- Affiches, panneaux et flèches se regardent, ils ne se lisent pas : aucun n'a de vue de lecture ni n'est un « indice » (25 décembre 2026).

- Test 1 : pas de guides sur la table. Une pièce au-dessus d'un trou se recentre, se redresse et tombe (`PushBlocks.settle`). Tombé dans le trou carré, R-01 sort par le sud et remonte par le toboggan (`SLIDE`), qui laisse 90 cm devant le mur.
- Les formes peintes du test 1 ont toutes la couleur de leur trou ; aucun autre jouet ne dit une autre règle.
- Portes de décor (`mockDoor`, `MOCK_DOORS`) : par pièce, une à taille humain et une à taille robot, sans collision ni mécanisme, avec un panneau qui dit qu'elle est fermée. Aucune ligne au sol n'y mène.

## La fin : CLERK et le conduit (SORTIE-1)

Demande de greg (26 décembre 2026) : à la fin, CLERK ouvre une trappe de conduit, a toujours l'air occupé et fait attendre un court instant ; entrer dans le conduit finit le niveau et affiche la solution pour le niveau 2.

- Le cagibi mesure 3,4 × 4 m (greg, 26 décembre, FIN-CLERK-1) : CLERK y est à l'étroit, avec la trappe pour seule sortie. Il reçoit R-01 à 1,1 m, sans E. Il finit sa ligne (« OCCUPE », 2,4 s), dit « UN INSTANT », contrôle, tamponne : la trappe s'ouvre environ 6 s après l'arrivée. Il la montre du doigt, chasse R-01 de la main (geste « Chasser de la main »), puis se remet au travail ; un plan de caméra (`vue-clerk`) montre le geste et la trappe.
- Le conduit file encore dix mètres tout droit dans le noir, puis tourne, mais un fond invisible arrête R-01 (greg, 27 décembre 2026). « Continuer » rend la main : R-01 peut revenir en arrière. La sortie n'est pas dessinée : l'écran de fin s'affiche quand R-01 passe dessus.
- L'écran de fin tient en entier dans la fenêtre, sans défilement, sur ordinateur comme sur téléphone (FIN-2, `src/apps/end-table.ts`) : la taille du texte s'ajuste, puis les détails cèdent la place. Le mot est toujours ce qu'il y a de plus grand.
- L'écran de fin donne la solution en grand : « NIVEAU SUIVANT », à écrire dans le formulaire de Big Z, qui est hors du jeu. Elle n'est plus écrite nulle part dans le décor ni dite par ZIA.
- Le montage est partagé : `clerkWayOut` (`src/content/maps/clerk-way-out.ts`) pose CLERK, son fil, la sortie et ses deux réactions ; la carte dessine le conduit.
- **Moteur** : champs facultatifs d'une sortie, `walk` (se prend en roulant dessus, sans E), `note` et `answer` (phrase et mot en grand de l'écran de fin). Réglables dans la fiche « Fin du niveau », écrits dans Orchestrer.

### Le point « Fin du niveau » (FIN-1)

Demande de greg (26 décembre 2026) : retirer du Lab l'objet 3D de sortie, poser un point à la place ; l'écran de fin s'affiche quand R-01 passe dessus.

- **Où** : Outils › Interactions › « Départ et sortie » › « Fin du niveau », ou le Catalogue. Dans le Lab, un volume vert avec un drapeau ; en jeu, rien n'est dessiné.
- **Données** : une sortie `walk: true` sans `model` (`isLevelEnd`, `src/content/unseen-volumes.ts`). Aucun champ nouveau, aucune migration. `size` règle la zone, `locked` attend un signal, `note` et `answer` remplissent l'écran de fin, qui s'affiche même sans eux.
- **Anciens niveaux** : une sortie avec sa trappe (`exit-hatch`) reste visible et se prend comme avant. Sa fiche offre « En faire un point invisible ». La trappe n'est plus proposée ni dans le Catalogue, ni dans Outils, ni dans Meshs.

- La disquette de saut est un objet, sur un carré jaune juste derrière la porte du test 2 ; E l'installe. ZIA la rappelle après 25 s (26 décembre 2026). L'étape « Test 2 » est validée en sortant par la porte battante, disquette prise ou non.

- Salle des sauts (26 décembre 2026) : une cloison remplace le rayonnage et les cartons qui cachaient la porte battante. Côté entrée, deux posters et la borne « Traverser la route » (mini-jeu Traversée). Elle ne fait rien avancer : ZIA commente la productivité et les réflexes quand R-01 la quitte.
- Pas de boost dans ce niveau (26 décembre 2026) : le niveau 02 l'apprend au joueur. Le tri réussi, ZIA indique la porte suivante, à gauche en revenant des trous, et la rappelle après 25 s.
- Arrêt d'urgence du test 1 (greg, 26 décembre 2026) : trop haut depuis le sol, il s'atteint en revenant avec le saut du test 2 (E en plein saut). Il n'arrête rien : l'avertisseur clignote et ZIA le commente, trois répliques puis plus rien. Ni le tri, ni les portes, ni les objectifs ne changent. Réaction `arret-urgence` de `02-formes.ts`.

## La salle des sauts (SAUTS-3)

Demande de greg (2 janvier 2027) : une montée bien plus complexe à finir, mais pas impossible ; une pièce agrandie, plus d'étapes, d'autres mécanismes en mouvement. Elle remplace le parcours de 26 étapes du 27 décembre 2026 (SAUTS-2).

| Partie | Mécaniques | Arrivée |
| --- | --- | --- |
| 1 | Marches inégales (la troisième, 43 cm plus haut, demande le saut chargé), monte-charge, poutre de 36 cm | Palier 1, 2,6 m |
| 2 | Deux navettes qui se croisent, deux plateaux qui tournent en sens contraire, un tourniquet sur le second | Palier 2, 3,55 m |
| 3 | Dalles qui tombent, corniche pour souffler, dalles intermittentes, dalle qui bascule | Palier 3, 5,2 m |
| 4 | Tapis de travers, tapis à contresens sous une barrière, passage bas à franchir tête repliée, deux tremplins de suite | Palier 4, 7 m |
| 5 | Une plaque fait apparaître un pont de trois dalles pour 7 secondes | Palier 5, 7,85 m |
| 6 | Grande roue à quatre nacelles, dalle intermittente, dalle qui tombe, tapis à contresens | Palier 6, 9,6 m |
| 7 | Navette, dalle qui bascule, puis le dernier palier qui cède une fois | Sommet, 10,3 m ; une plaque y dit que la porte du bas était ouverte depuis le début |

- **Reprise** : un palier traversé devient le point de reprise. Tomber dans la fosse y ramène : une chute coûte une partie, jamais toute la montée.
- **Fosse** (`PIT`) : elle n'est pas sous les bords des paliers ni au pied de la tour. On peut donc toujours redescendre pour prendre la vraie sortie. Tombé à côté, R-01 roule dans la fosse et retrouve son palier.
- **Pas de raccourci** : le test calcule la portée du saut entre toutes les étapes. Chacune mène à la suivante, aucune n'en saute une.
- **Rien n'écrase R-01** : navettes, nacelles, barrière et tourniquet s'arrêtent contre lui.
- **Un seul rythme à la fois** : deux mécanismes à attendre sont toujours séparés par un endroit où s'arrêter (`rebord`, `rebord-2`, corniches).
- Jouée en entier par un script aux vraies commandes, clavier et tactile : 2 min 27 s, sans erreur de sa part. Un joueur y passera bien plus longtemps.
- Gardés pour les niveaux suivants : boost, mains, humanoïde, plateformes sur vérins.

## Valeurs choisies, à ajuster après essai

| Réglage | Valeur | Où |
| --- | --- | --- |
| Batterie au départ | 50 % | `niveau-1.ts` |
| ZIA montre la sortie du test 2 | 900 s dans la pièce, ou batterie à 25 % après 60 s | `03-mobilite.ts` |
| Porte fermée après une erreur | environ 180 s, 45 s pour qui a déjà joué | `04-observation.ts` (`SHUT`) |
| Plateaux tournants, dalles qui tombent | 40° puis 35° par seconde en sens contraire, 1 s | `03-mobilite.ts` (`SPIN`, `SLAB`) |
| Dalles intermittentes | une moitié puis l'autre toutes les 4 s, 1,2 s ensemble à chaque relais | `03-mobilite.ts` (`PULSE`) |
| Tapis | 0,7 m/s à contresens, 0,35 m/s de travers, 0,8 m/s pour le dernier | `03-mobilite.ts` (`BELTS`) |
| Pont minuté | 7 s après avoir quitté la plaque | `03-mobilite.ts` (`BRIDGE`) |
| Dalle qui bascule | à plat 3 s, penchée à 50° puis de retour en 3 s ; elle frémit avant | `03-mobilite.ts` (`TIPPING`) |
| Barrière, tourniquet | ouverte 2,6 s sur 6,2 s ; un tour en 7,2 s | `03-mobilite.ts` (`GATE`, `CLIPS`) |
| Grande roue | rayon 1,2 m, 0,5 m/s | `03-mobilite.ts` (`WHEEL`) |
| Relances de Rouge | 15, 31, 49 puis 74 s après la question | `04-observation.ts` (`PRESSURE`) |
| Félicitations de vitesse | 130 s, puis 260 s | `05-fete.ts` (`SPEED`) |
| Profils rapide, standard, lent | 7, 18 et 35 minutes | `05-fete.ts` (`PROFILES`) |

## Suivi

Le temps par pièce est compté dans des mémoires `temps-…`. Temps total, distance, sauts, chutes, batterie et réponses à ZIA viennent des statistiques de la partie. Les essais de tri sont dans `tri-essais`.

## Ce que le moteur y gagne

- **Plateau tournant** : champ facultatif `spin` d'une plateforme ronde et fixe (degrés par seconde, positif vers la gauche). R-01 posé dessus tourne avec elle. Réglage « Plateau tournant » de l'inspecteur, phrase dans Orchestrer.
- **Plateforme ronde** : une troisième boîte de collision couvre les diagonales, où R-01 basculait avant le bord. La bordure « bande » existe aussi sur un disque.
- **Scores projetés** : un vidéoprojecteur du kit montre « Le tableau des scores de la partie », comme un écran plat. Il s'allume à l'approche ou par l'action « Afficher les scores ».
- **Affiches** : « Portrait de la plante » et « Force robotique ».

## Tests

`tests/niveau-1.test.ts` joue le niveau en simulation : parcours complet, mauvaises réponses, deuxième partie, montée de la tour en entier avec chutes et reprises, absence de raccourci. `tests/turntable.test.ts` : le plateau tournant.
