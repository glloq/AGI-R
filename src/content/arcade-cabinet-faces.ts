/**
 * Faces de la borne d'arcade du kit (MJ-12, BA-1), à part de ses triangles (lot OPTIM-2b, docs/119) :
 * l'écran et le fronton servent au jeu dès la première image (`terminal-screen.ts`), les triangles
 * seulement au lot de décor 31, chargé avec les salles qui ont une borne. La face d'écran est celle
 * qu'écrit `tools/arcade-cabinet/convert.mjs` en fin de conversion.
 */
/** Bords bas et haut de la face d'écran (boîte unité, y et z ; elle couvre toute la largeur). */
export const ARCADE_SCREEN_FACE = { bottom: [-0.263, 0.092], top: [0.233, -0.015] } as const;

/** Bords bas et haut du fronton lumineux (lot BA-1 : titre du jeu ; boîte unité, y et z). */
export const ARCADE_MARQUEE_FACE = { bottom: [0.272, 0.063], top: [0.5, 0.194] } as const;
