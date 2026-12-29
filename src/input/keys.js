/**
 * How fast the hands turn the wheel when the player has only keys (arcade driving), in full turns a second. Quickly to a bit over half:
 * that is a clean bend. Then slowly to the end, where the tail comes out: a short press steers, a long one slides.
 */
export const keyRate = (key, now) => (!key ? 7 : key * now < 0 ? 11 : Math.abs(now) < 0.55 ? 7 : 1.9);
