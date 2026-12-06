/** Reads a texture imported in this browser (`tex-…`) as a canvas. */
export type TextureReader = (id: string) => Promise<HTMLCanvasElement | undefined>;

let reader: TextureReader | undefined;

/**
 * Lets pictures read the textures imported in this browser. The Studio entry turns it on; the game
 * never does (ADR 0101 DP6): its images come from its package. No dependency, so that the Studio
 * entry stays small.
 */
export function useAuthorTextures(read: TextureReader) {
  reader = read;
}

/** The reader turned on by the Studio, if any. */
export const authorTextures = () => reader;
