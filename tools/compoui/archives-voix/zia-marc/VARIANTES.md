# Banc de voix AGI-R : sélection et passes de recherche

## À préserver

- 36 identifiants canoniques (34 contrastes dans le profil France : deux fusions). Plafond physique du registre : 64 entrées, donc au plus 28 variantes. Ne pas allouer toutes les places par principe.
- Témoin : COMPOUI 5bc658e avant le registre contextuel. Les 5 voix, le banc de 20 phrases, le mode électronique volontaire et les corrections séparées (R, sibilantes, souffle, bourdonnement, niveaux) restent présents.
- Prototypes isolés : « ZIA : fond atténué » (branche de travail hors ligne), lexique technique TLFi (hors branche). Aucun ne devient implicitement un nouveau préréglage.
- Les variantes s'ajoutent à la synthèse par le contexte, sans WAV ni piste supplémentaire. Le nombre d'entrées ne dit pas combien de calculs sont activés en même temps. Jeu publié intact.

## Candidats au départ (39/64)

| ID | Phonème et contexte | Modifications | État |
|---|---|---|---|
| an-fin | AN, fin de groupe | Trajectoire légère de F2 et pôle nasal de fin | À écouter |
| in-fin | IN, fin de groupe | Léger mouvement F2 différent du AN et du ON | À écouter |
| on-fin | ON, fin de groupe | Pôle nasal de fin moins dominant, médium plus bas en fin | À écouter |

Les trois sont désactivés dans les phrases par défaut. Le banc permet de comparer son seul et phrase en contexte. Durée inchangée et contextes non ciblés bit à bit inchangés sur cinq voix à ×1 et ×2,5. Pas de preuve d'amélioration perceptive à ce stade.

## Plan

1. Vérifier la stabilité nasal/oral avec « bon / beau », « banc / bas », « bain / baie » ; comparer en syllabe, fin de groupe, et devant occlusive ; conserver manuellement les meilleurs paramètres avec l'identité de la voix.
2. Contraster /i y u/, /œ ø ə/, et comparer des syllabes faibles/finales à plusieurs débits. Ne pas ajouter un nouveau slot si l'existant s'améliore de manière stable.
3. Isoler les cas R, attaques P/T/K B/D/G et semi-voyelles seulement si les contrôles montrent un défaut nouveau. Distinguer transcriptions erronées, source, filtres, jonctions et rythme.
4. Tester sur des phrases jamais utilisées au réglage, garder le témoin, les candidats, et les rejets/inconclusifs. Ne pas prendre une mesure spectrale pour une validation de compréhension ou d'accent.
5. Pour une intégration future, rendre un buffer mono par phrase et par préréglage, mettre en cache seulement les répliques réellement utilisées et mesurer CPU/RAM sur une machine modeste. Ne pas ajouter la chaîne au jeu avant validation.

## 04 h Paris — Contraste AN/IN/ON, avant sélection

`audit-nasals.mjs` compare le profil spectral des derniers 32 % environ de la voyelle
(centrés à 79 %), à énergie normalisée, entre chaque nasale et une voyelle orale
dans le même contexte. 12 paires, 5 voix, ×1/×2,5, son seul, mot, phrase, contrôle interne.
Une série séparée remplace le préfixe de la phrase par « Répète », « Essaie » ou « J’ai noté ».
Les mêmes mots sont réutilisés : ce contrôle teste le contexte inédit, pas de nouveaux mots.
Un contraste plus grand est un indice acoustique, pas une preuve de naturel ou d’intelligibilité.

| Variante | AN en phrase initiale / inédite | IN | ON | Décision |
|---|---:|---:|---:|---|
| Première série : pôle réduit et F2 ajusté | −2,42 % / non testé | −4,66 % / non testé | −0,50 % / non testé | AN et IN écartés pour ce critère ; ON sans gain démontré |
| Pôle augmenté seul | +1,62 % / +1,58 % | +0,27 % / +0,27 % | +0,73 % / +0,66 % | AN à garder en repli, IN/ON pas assez stables |
| Miroir : pôle augmenté et sens de F2 inversé | +2,81 % / +2,68 % | +1,37 % / +3,42 % | +2,75 % / +1,58 % | AN prioritaire à écouter ; IN/ON en réserve |

AN miroir : `tailNas:1.14, f2:1.02`, 38/40 profils mieux séparés sur les phrases de contrôle
(seuil ±0,2 %), 1 moins séparé. IN miroir : `1.10, .96`, 26/40 mieux et 12 moins.
ON miroir : `1.16, 1.04`, 27/40 mieux et 12 moins. Aucun réglage hors contexte :
durées inchangées, témoins oraux et nasales non finales identiques échantillon par échantillon.
`AGI_R_NASAL_MODE=pole|miroir` choisit l'alternative ; `AGI_R_NASAL_HELD_OUT=1`
choisit les préfixes de contrôle. Sortie détaillée si `AGI_R_AUDIT_FULL=1`.
Les réglages miroir sont une expérience, pas une prescription phonétique : inspiration
pour séparer le pôle nasal et F2, [Carignan 2014](https://www.sciencedirect.com/science/article/abs/pii/S0095447014000527).


## 05 h Paris — Voyelles orales avant une occlusive (40/64)

`node audit-orales.mjs` : 1 500 comparaisons, cinq voix, débits ×1 et ×2,5.
`AGI_R_ORAL_HOLDOUT=1 node audit-orales.mjs` : 120 comparaisons avec de vrais
segments « Mode neutre », « Deux portes », « Je veux partir » et « Neutre ».
Le segment opposé est un contrefactuel phonétique, pas forcément un mot.
L'étude [Georgeton et al. (2012)](https://aclanthology.org/F12-1.pdf#page=171)
justifie d'examiner les formants, pas d'appliquer ces réglages tels quels à une voix.

- **EU fermé avant occlusive, F1 ×0,94** : candidat (désactivé par défaut).
  Distance médiane en phrases +9,44 % face à ŒU et +8,91 % face au schwa ;
  en contrôle indépendant respectivement +9,11 % (10/10) et +21,85 % (9/10).
  Le contrôle avec É écarte un rapprochement spectral sur 19/20 cas (+81,72 % médian,
  pourcentage amplifié par la faible distance de départ). Ce n'est pas un gain de compréhension mesuré.
- F1 ×0,90 : contraste encore plus marqué, conservé dans le script pour écoute,
  non retenu comme candidat par prudence. Ajouter +4 % de F2 au réglage doux
  n'améliore pas les résultats de manière régulière.
- **U** : F2 −4 % rapproche U de I ; +4 % sépare un peu I mais dégrade un peu
  OU. Aucun nouveau son U. Ne pas toucher I/OU par simple extrapolation.
- Durée, voyelle orale témoin et mots sans occlusive inchangés à l'échantillon.
  Aucun filtre par image, effet additionnel, ou fichier audio livré au jeu.

## 06 h Paris — R entre voyelles (41/64)

`node audit-r-context.mjs` : compare les mêmes cinq voix à ×1 et ×2,5 sur
six contextes cibles (dont deux R dans « Le robot apparaît ») et six témoins
(« bruit », « porte », lettre après silence, etc.). Les suites phonétiques
sont explicites : on mesure le rendu du R et non le transcripteur.
Chaque rendu compare son résidu aléatoire au même rendu sans souffle.

- **R entre deux voyelles, souffle central ×0,68** : candidat à écouter.
  Sur 70 segments, le résidu central perd −3,35 dB en médiane et au moins 2 dB
  sur chacun. Conservation du résidu aux bords : au moins 94 % à l'attaque
  et 91 % à la sortie, chiffres sur l'amplitude RMS. Signal voisé sans souffle
  et durée inchangés exactement ; 180 témoins hors contexte identiques.
- ×0,52 donne −5,68 dB mais fait davantage baisser le souffle des bords
  (jusqu'à 87 % en sortie) : réserve pour écoute, pas dans le banc.
- ×0,82 conserve davantage les bords, réduction centrale plus faible
  (−1,72 dB) : non retenu. Aucun ajustement du R près d'une consonne.
- Ceci cible un grésillement mesuré, pas un jugement sur la prononciation.
  Comparer « Une erreur » et « ara » dans le banc. Par défaut, le R ne change pas.

## 07 h Paris — Contraste de voisement P/B, T/D, K/G (44/64)

`node audit-occlusives.mjs` produit 1 080 comparaisons sur cinq voix, à
×1, ×2,5 et ×4,5 : syllabes, phrases porteuses et deux cadres réservés au
contrôle. Trois réglages renforcent le milieu de la fermeture des consonnes
voisées sans déplacer leur relâchement. Le principe du voisement est décrit par
[Temporal control and compensation for perturbed voicing feedback, 2014](https://pmc.ncbi.nlm.nih.gov/articles/PMC4032409/) ;
l'amplitude choisie ici n'est pas mesurée dans un corpus.

- **B, D et G suivis d’une voyelle, ×1,30 au centre de la fermeture** :
  trois candidats, un par phonème pour comparer chaque paire à l'écoute.
  En contexte réservé, +2,24 dB médian pour chaque consonne. Le relâchement
  bruité reste identique à la précision Float32 (tolérance 10⁻⁶), la durée
  ne change pas. Les échantillons de P/T/K et les 270 contrôles avant R ou pause
  restent identiques. À 8–20 ms dans la voyelle suivante, différence de signal
  <0,01 % RMS pour ce réglage sur les cas testés.
- ×1,15 a un effet plus faible (environ +1,2 dB) ; ×1,45 en réserve
  si ×1,30 est imperceptible. Un bourdonnement plus fort n'est pas
  nécessairement une meilleure articulation : comparer avant de valider.
- N’agit pas sur la distinction B/D/G entre eux, ni sur celle de P/T/K entre
  eux. Ces autres indices d'articulation ne sont pas déclarés corrigés.

## 08 h Paris — Contraste V/F et J/CH (46/64)

`node audit-fric-context.mjs` : 540 comparaisons, cinq voix, débits ×1/×2,5/×4,5,
syllabes et phrases (« On va vite », « Place le jeton », « La joue est rouge »).
La [recherche de Chottin et al. (2026)](https://pubmed.ncbi.nlm.nih.gov/42241102/)
motive la distinction périodique/apériodique, mais emploie une autre mesure.
Ici, on soustrait un rendu à souffle nul à la même synthèse pour isoler le résidu.

- **V et J devant voyelle : souffle central ×0,80**. Variantes pour l’écoute,
  désactivées par défaut. Résidu médian −1,93 dB au centre pour chaque
  consonne, au moins 93,8 % de l'amplitude RMS du souffle à l'attaque et
  94 % en sortie ; le signal sans souffle est identique échantillon par
  échantillon. Durées inchangées. 585 contrôles F/CH ou hors contexte identiques.
- À ×0,70 le souffle baisse davantage (−3,09 dB) mais les bords tombent à
  environ 91 % ; conservé dans l'audit seulement. ×0,90, −0,91 dB : écarté.
- Écouter surtout « vous/fou » et « joue/chou » au même volume et au même débit.
  Une proportion de souffle différente ne prouve pas une meilleure reconnaissance.
  Aucun son **Z/S** ou semi-voyelle modifié ici.

## 09 h Paris — Liaisons et rythme, aucun son ajouté (46/64)

Option **Liaisons ciblées**, désactivée par défaut : neutralise les liaisons
erronées avant « et » et une courte liste de mots à y disjonctif (« yaourts »,
« yachts »), et autorise quelques h muets vérifiés après déterminant (« hélices »,
« hélicoptères »). Les groupes numériques (« deux et trois »), le texte libre
et les mots en h aspiré servent de tests, conformément aux
[contextes de liaisons interdites de l’OQLF](https://vitrinelinguistique.oqlf.gouv.qc.ca/23552/la-prononciation/liaisons/contextes-de-liaisons-interdites).
Ce n'est pas un dictionnaire intégral du h ou du y et cela ne corrige pas la
prononciation lexicale des mots concernés. Une saisie phonétique manuelle
est conservée. Aucune option appliquée aux phrases figées.
`node audit-enchainements.mjs` : cinq cas modifiés, 18 témoins, 75 paires de
rendus sur 5 voix à ×1, ×2,5 et ×4,5, et contrôle de la case dans Chromium.

**Schwa supprimé automatiquement : écarté**, même dans le contexte prudent
voyelle + clitique + attaque simple. Sur six phrases ciblées, retirer la
syllabe faisait changer le régime d'accentuation du moteur : selon le cas,
jusqu'à ~24 ms gagnées ou ~62 ms ajoutées malgré le phonème en moins.
Ni voix plus naturelle ni rythme mieux maîtrisé ne sont démontrés.
Reprendre ce point seulement en préservant la structure et les durées des
autres syllabes ; ne pas effacer de schwas en masse.

## 10 h Paris — Sélection mise à l’écoute, sans nouveau son (46/64)

« Écoute à l’aveugle » sépare le test de l’atelier de voix. Huit nouvelles
répliques, phonèmes fixés pour ne pas tester simultanément le transcripteur.
Chaque phrase oppose le témoin sans variantes à la combinaison de huit
candidats : **AN, EU, R, B, D, G, V et J**. Les deux nasales moins régulières
**IN et ON** restent écoutables séparément dans le banc, pas dans la sélection.
Le côté témoin change aléatoirement indépendamment pour chaque phrase ; aucun
choix n'est transmis ni enregistré au-delà de la page. « Pareil » reste possible.
Les liaisons ciblées du texte libre ne sont pas incluses dans cet A/B.

`node audit-ecoute.mjs` : 120 paires (huit phrases × cinq voix × trois débits
×1, ×2,5 et ×4,5). Tous les candidats entrent effectivement en jeu sur les
segments annoncés. Les durées de chaque paire correspondent à l'échantillon ;
plus grand écart RMS mesuré 0,022 dB après normalisation, pas une mesure de
sonie humaine. Chromium hors ligne à 430 px, transport clavier, révélation
après les deux écoutes, saisie libre et phonèmes manuels intacts, aucun accès
réseau. Les écoutes servent à décider si les améliorations sont perceptibles ;
aucun score de compréhension instrumentale n'est présenté comme un avis humain.

## Retour d'écoute — terminaison « -tion »

Le transcripteur traite la finale nominale `-tion(s)` comme /sjɔ̃/ :
« activation », « fonction », « station », « transitions ». Il conserve /tjɔ̃/
après S/X dans les cas usuels (« question », « gestion », « bastion »)
et après « nous » pour les formes verbales prévues (« nous portions »),
distinctes de « deux portions ». Le cas de « étions » est explicite.
Règle générale et exceptions : [OQLF, prononciation de TIO](https://vitrinelinguistique.oqlf.gouv.qc.ca/23921/la-prononciation/prononciation-de-mots-particuliers/prononciation-des-mots-formes-avec-les-lettres-tio).
Déclenchement en fin de mot seulement, via les règles françaises existantes.
Les débuts de mots hors lexique restent signalés comme estimés : ce n'est pas
un analyseur grammatical complet. Aucun son ajouté ; le banc reste à 46/64.

`node audit-tion.mjs` : 14 transcriptions, sept témoins hors finale,
45 synthèses sur cinq voix à trois débits, et lancement depuis le texte libre.
