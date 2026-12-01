import { Color, SphericalHarmonics3, Vector3 } from 'three';

/** The fill light of a room: three faint suns 120° apart (room schema `lighting.fill`). */
export interface FillLight {
  readonly intensity: number;
  readonly color: string;
  readonly azimuth: number;
  readonly elevation: number;
}

/** Unit vectors towards the three suns (where their light comes from), in degrees around Y. */
export function fillDirections({ azimuth, elevation }: Pick<FillLight, 'azimuth' | 'elevation'>) {
  const up = elevation * Math.PI / 180;
  return [0, 120, 240].map(offset => {
    const around = (azimuth + offset) * Math.PI / 180;
    return new Vector3(Math.cos(up) * Math.sin(around), Math.sin(up), Math.cos(up) * Math.cos(around));
  });
}

/**
 * The three suns as spherical harmonics (order 2): a directional light is a point of radiance,
 * its coefficients are its intensity times the basis in its direction. A three.js LightProbe
 * with these gives each face the light of the three suns (no specular, no shadow) for the cost of
 * one ambient term per pixel, instead of three directional lights.
 */
export function fillHarmonics(fill: FillLight, target = new SphericalHarmonics3()) {
  target.zero();
  const basis = new Array<number>(9).fill(0);
  const color = new Color(fill.color).multiplyScalar(fill.intensity);
  for (const direction of fillDirections(fill)) {
    SphericalHarmonics3.getBasisAt(direction, basis);
    target.coefficients.forEach((coefficient, index) => {
      coefficient.x += color.r * basis[index]!;
      coefficient.y += color.g * basis[index]!;
      coefficient.z += color.b * basis[index]!;
    });
  }
  // Order 2 rings: below suns gathered at one height the sum dips under zero (−0.12 per unit
  // of intensity straight down), which would darken undersides lit by the ambient. The lowest
  // irradiance is lifted back to zero by a uniform term (band 0).
  const lowest = new Vector3(Infinity, Infinity, Infinity);
  const value = new Vector3();
  for (const normal of PROBES) lowest.min(target.getIrradianceAt(normal, value));
  target.coefficients[0]!.addScaledVector(lowest.min(new Vector3()), -1 / IRRADIANCE_BAND_0);
  return target;
}

/** Factor three.js applies to coefficient 0 to get irradiance (π · Y₀₀). */
const IRRADIANCE_BAND_0 = 0.886227;

/** Directions where the irradiance is checked: a 15° grid of the sphere. */
const PROBES = Array.from({ length: 13 }, (_, i) => (i - 6) * 15 * Math.PI / 180).flatMap(up =>
  Array.from({ length: 24 }, (_, j) => j * 15 * Math.PI / 180).map(around =>
    new Vector3(Math.cos(up) * Math.sin(around), Math.sin(up), Math.cos(up) * Math.cos(around))));
