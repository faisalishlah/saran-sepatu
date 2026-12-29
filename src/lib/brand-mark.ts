export const BRAND_NAME = 'Saran Sepatu';

export const BRAND_MARK_VIEWBOX = '0 0 124 100';

/**
 * Exact 1B two-tone interlocking "SS" monogram paths (viewBox 0 0 124 100,
 * matching the true 1.24:1 forward-leaning aspect ratio of the reference),
 * with exact 180-degree rotational symmetry around (62, 50).
 */
export const BRAND_MARK_UPPER_PATHS = [
  // Upper-left S-chevron
  'M 42 0 L 71.5 0 L 42 29.5 C 37.5 34 37.5 39 42.5 43.5 L 60.5 59 L 45 72 L 19.5 50 C 11.5 43 11.5 28 19.5 20.5 Z',
  // Upper-right crown tail
  'M 93.5 0 L 124 0 L 104 20.5 L 89 20.5 C 76.5 20.5 69 25.5 60.5 36.5 L 55 32.5 L 75 9 C 80 3 86 0 93.5 0 Z',
] as const;

export const BRAND_MARK_LOWER_PATHS = [
  // Lower-right S-chevron (180° rotation of upper-left around 62, 50)
  'M 82 100 L 52.5 100 L 82 70.5 C 86.5 66 86.5 61 81.5 56.5 L 63.5 41 L 79 28 L 104.5 50 C 112.5 57 112.5 72 104.5 79.5 Z',
  // Lower-left foot tail (180° rotation of upper-right around 62, 50)
  'M 30.5 100 L 0 100 L 20 79.5 L 35 79.5 C 47.5 79.5 55 74.5 63.5 63.5 L 69 67.5 L 49 91 C 44 97 38 100 30.5 100 Z',
] as const;

export const BRAND_MARK_DARK_PATHS = BRAND_MARK_UPPER_PATHS;
export const BRAND_MARK_ORANGE_PATHS = BRAND_MARK_LOWER_PATHS;
