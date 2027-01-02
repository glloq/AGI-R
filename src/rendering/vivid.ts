import { ShaderChunk } from 'three';

/** How much further from grey, and how much of a gentle contrast (GRAPHISME-16, docs/257). */
export const VIVID = { colour: 1.18, contrast: 0.35 } as const;

/**
 * Bolder colours (GRAPHISME-16, docs/257): a few operations at the end of every lit material, on the
 * colour as it goes to the screen. What is drawn apart (texts, faces, warning lights, photos) stays as its author chose it.
 */
export function installVivid() {
  if (ShaderChunk.colorspace_fragment.includes('agiGrey')) return;
  ShaderChunk.colorspace_fragment += `
#if defined( TONE_MAPPING ) && ( defined( STANDARD ) || defined( LAMBERT ) )
{
	vec3 agiGrey = vec3( dot( gl_FragColor.rgb, vec3( 0.299, 0.587, 0.114 ) ) );
	vec3 agiBold = clamp( mix( agiGrey, gl_FragColor.rgb, ${VIVID.colour} ), 0.0, 1.0 );
	gl_FragColor.rgb = mix( agiBold, agiBold * agiBold * ( 3.0 - 2.0 * agiBold ), ${VIVID.contrast} );
}
#endif
`;
}
