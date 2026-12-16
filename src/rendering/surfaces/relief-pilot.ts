import type { MeshStandardMaterial } from 'three';
import { patchShader } from '../shader-patch';

const MAP = '#include <map_fragment>';
const NORMAL = '#include <normal_fragment_maps>';

/** The A/B pilot is deliberately limited to opaque built-in finishes with relief explicitly set. */
export function pilotReliefApplies(pilot: boolean, id: string, relief?: number, emission?: number) {
  return pilot && (id === 'tiles' || id === 'tread-plate') && !!relief && relief > 0 && !emission;
}

/**
 * Derive a height gradient from the albedo sample already in the shader. Capture it before
 * multiplying by vertex tint or grain. No extra texture, extra sample, or geometry. This is
 * an experiment: large deliberately dark marks may not behave like a real height field.
 */
export function patchMapRelief(material: MeshStandardMaterial, strength: number) {
  return patchShader(material, 'agiMapReliefPilot', MAP, shader => {
    if (!shader.fragmentShader.includes(NORMAL)) throw new Error('Ancre de normales du pilote relief absente.');
    shader.uniforms.agiMapReliefStrength = { value: strength };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float agiMapReliefStrength;')
      // Keep Three's map chunk: decode, sampling, multiplication and alpha stay unchanged.
      .replace(MAP, `${MAP}
        #ifdef USE_MAP
          float agiMapHeight = dot(sampledDiffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
          vec2 agiHeightSlope = vec2(dFdx(agiMapHeight), dFdy(agiMapHeight));
        #endif
      `)
      .replace(NORMAL, `${NORMAL}
        #ifdef USE_MAP
          vec3 agiMapDx = dFdx(-vViewPosition);
          vec3 agiMapDy = dFdy(-vViewPosition);
          vec3 agiMapRx = cross(agiMapDy, normal);
          vec3 agiMapRy = cross(normal, agiMapDx);
          float agiMapDet = dot(agiMapDx, agiMapRx) * faceDirection;
          vec3 agiMapGradient = sign(agiMapDet) * (agiHeightSlope.x * agiMapRx + agiHeightSlope.y * agiMapRy);
          // Bound the apparent tilt at thin edges and grazing angles.
          vec3 agiMapTilt = agiMapGradient * (agiMapReliefStrength / max(abs(agiMapDet), 1e-8));
          normal = normalize(normal - agiMapTilt / max(1.0, length(agiMapTilt) * 2.0));
        #endif
      `);
  });
}
