# Directions en vigueur, pistes fermées

À lire avant de proposer un chantier. Les choix viennent de l'auteur (greg) ou de mesures. Le détail de chacun est dans l'[ADR](../adr/README.md) ou le document cité.

## Ce que veut l'auteur

- **Des niveaux simples et complexes, faciles à faire.** Les parties du Lab restent cohérentes entre elles : mêmes gestes, mêmes mots, même ordre.
- **Aucune logique cachée.** Tout ce qu'un objet fait se voit et se change dans Orchestrer.
- **Un geste pose un objet déjà réglé et déjà relié.** L'auteur ajuste ensuite.
- **Les vieux PC d'abord.** 20 images par seconde, 30 au plus. Un effet qui coûte à chaque pixel doit se justifier.
- **Le jeu ne charge que ce que le niveau utilise.** Limite 500 ko de JavaScript initial, cible 450. Le Neural Boot est compté à part, 30 ko.
- **Le Lab suit le jeu et son histoire.** Il n'est jamais « fini » : une épreuve nouvelle peut demander un outil nouveau.
- **Un niveau écrit en code doit pouvoir se refaire dans le Lab.** Ce qui est impossible ou pénible à la main est un défaut du Lab ([docs/200](../200-lab-refaire-les-niveaux.md)).
- **Complexe est la carte d'essai** : elle montre ce que l'auteur n'a pas encore validé, et rien d'autre ([docs/178](../178-complexe-a-juger.md)).
- **Le Neural Boot n'est que dans le jeu**, jamais dans le Lab ([ADR 0226](../adr/0226-fenetre-de-chargement-du-lab.md)).
- **Les mini-jeux se lancent depuis une borne d'arcade**, avec un cadre commun.
- **Seuls les niveaux faits par l'auteur sont publics.** Rien dans le dépôt n'annonce la suite.

## Ce qui a été retiré : ne pas le remettre

| Retiré | À la place |
|---|---|
| Carnet du joueur | une touche de téléphone et les conversations. L'id `notebook` reste lu, sans effet |
| R-01 détaillé chargé après coup | un seul robot, léger ([docs/120](../120-rigging-robot-r01.md)) |
| Éditeur de terminal dans l'atelier ZIA | conversations en nœuds ([docs/108](../108-onglet-zia-en-noeuds-par-ia.md)) |
| IA « Chef », « Maintenance » et chats | cinq IA nommées par leur couleur |
| Onglets Réactions et Câblage, fiche dans l'inspecteur | phrases au centre d'Orchestrer ([docs/174](../174-orchestrer-clair.md)) |
| Outil Énigmes | Actionneurs, plus les énigmes prêtes d'Orchestrer |
| Scènes d'exemple des débuts | Complexe, Usine, Atelier des cubes, Noir et les niveaux publiés |
| Halo autour des lampes de pièce, soleil par défaut | lampes calculées aux sommets ([docs/170](../170-lumieres-par-piece.md)) |

## Écarté, avec la raison

| Piste | Raison |
|---|---|
| Moteur physique externe | les règles déterministes suffisent et se rejouent ([ADR 0132](../adr/0132-physique-du-deplacement.md)) |
| ECS, React, WebGPU, second moteur de rendu | aucun manque mesuré, et du poids |
| Lire l'image pour décider d'une énigme | le résultat changerait avec le profil et la carte graphique |
| Formules ou code dans un niveau | données fermées, lisibles par le Lab ([ADR 0245](../adr/0245-logique-modulaire-des-reactions.md)) |
| Index spatial, graphe compilé, bitsets dans la simulation | un pas coûtait au plus 32 µs dans l'étude du 7 décembre : rien à gagner |
| Portails, LOD, imposteurs | peu d'objets loin ; les pièces hors de vue ne sont déjà pas dessinées ([ADR 0234](../adr/0234-pieces-en-vue.md)) |
| Lightmaps, sondes par pièce, KTX2, atlas | textures faites par le code, gain nul ou négatif dans les mesures |
| Bloom, GI temps réel, post-traitement obligatoire | coût par pixel ([docs/171](../171-astuces-shader-a-faible-cout.md)) |
| Zones du niveau préparées pendant le jeu | essayé, écarté ([docs/157 § 4](../157-export-selon-la-portee.md)) |
| Contrôles du niveau retirés du jeu pour gagner du poids | un niveau abîmé ne serait plus détecté ([docs/153](../153-demarrage-en-peu-de-fichiers.md)) |

Une piste écartée peut revenir si sa raison tombe : le dire, et mesurer.

## Erreurs déjà faites

- Livrer une fonction qui marche en test mais que rien ne permet d'atteindre dans le Lab.
- Ajouter un réglage dans un seul atelier alors que trois en montrent un proche.
- Dire « terminé » ou « fluide » sans avoir mesuré sur du matériel.
- Chercher un défaut dans l'interface alors que le niveau n'a jamais été joué jusqu'au bout.
- Se fier à un ancien document : si un texte et le code se contredisent, **le code fait foi**, et le texte est à corriger dans la même PR.
