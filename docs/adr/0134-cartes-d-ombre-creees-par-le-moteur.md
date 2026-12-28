# ADR 0134 — Cartes d'ombre créées par le moteur, sans image de couleur lourde

Date : 2026-12-07. Statut : accepté. Documents : [étude 09](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/engine/low-resource/09-memoire-et-style-bd.md) (M1, M2, § 7 bis), ADR 0046 (filtrage des ombres), `src/rendering/shadow-target.ts`.

## Contexte

Three.js r187 crée chaque carte d'ombre comme une cible de rendu complète : la texture de profondeur que les shaders lisent, et une texture de couleur RGBA de même taille que rien ne lit. Mesuré sur les appels WebGL de la page : 8 Mo pour une carte de 1024², 12 Mo pour les six faces de 512² d'une lampe ponctuelle. Dans le laboratoire (deux lampes ponctuelles), 24 Mo sur 27 Mo de textures.

Le moteur estimait ces cartes à 4 octets par texel, doublés pour une lampe ponctuelle : 2 à 6 fois moins que la réalité.

## Décision

1. Le moteur crée lui-même la cible d'une lampe qui projette (`leanShadowMap`), avant l'image qui dessine les ombres : même profondeur que Three.js (24 bits, comparaison matérielle), couleur d'un octet par texel. Three.js ne crée une carte que si `shadow.map` est nul : il reprend la nôtre.
2. Hors du filtrage que le moteur utilise (`PCFShadowMap`) ou au-delà de la taille que le pilote accepte, la carte est laissée à Three.js.
3. Une carte d'ombre compte **5 octets par texel** partout où le moteur estime la mémoire (`shadowMapBytes`), six faces pour une lampe ponctuelle.

## Conséquences

- Mémoire : −3 Mo par carte de 1024², −4,5 Mo par lampe ponctuelle ; image identique au pixel (mesuré en rendu logiciel sur quatre scènes).
- Le moteur dépend d'un détail de Three.js de plus. Un test de garde (`tests/shadow-target.test.ts`) lit les trois lignes de `WebGLShadowMap.js` concernées et échoue si elles changent.
- Piège consigné : Three.js ne met à jour la projection de la caméra d'ombre qu'en créant la carte lui-même ; `leanShadowMap` le fait à sa place.
- L'estimation « mémoire graphique » d'un niveau à lampes ponctuelles monte sans que le niveau ait changé. Aucun seuil de `budgets.ts` n'est modifié.
- Non retenu ici : la profondeur sur 16 bits (2 à 3 Mo de plus par carte, écart d'au plus 12/255 sur des bords d'ombre) ; à qualifier sur matériel.
- Retour arrière : retirer l'appel dans `view.ts` rend l'allocation à Three.js.
