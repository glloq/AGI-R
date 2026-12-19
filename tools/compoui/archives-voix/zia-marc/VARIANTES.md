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
