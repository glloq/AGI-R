type Place = readonly [number, number, number];

/**
 * Where a slime is drawn in play while an animation of the level moves or sizes it: on its body, which
 * goes by itself, raised as the animation raises it. Its body never follows an animation: drawn
 * where the clip puts it, it would stand at its first place while it hunts and shoots from elsewhere.
 */
export const slimePlace = (home: Place, body: Place, animated: Place | undefined): Place => (animated ? [body[0], body[1] + animated[1] - home[1], body[2]] : body);
