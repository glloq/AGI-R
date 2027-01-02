/*
 * What is seen through a window with nothing behind it (docs/259): a picture painted by the graphics card,
 * from the way the eye looks. A town far away slides behind the frame as R-01 goes by, a wall across the yard
 * more than the town: no texture, no geometry, one quad a window.
 * The order of the views is that of WINDOW_VIEWS (content/windows.ts).
 */
export const VIEW_VERTEX = `
attribute vec4 agiView;
attribute vec3 agiTint;
varying vec3 vAgiAt;
varying vec3 vAgiOut;
varying vec2 vAgiPlace;
varying vec3 vAgiTint;
flat varying vec2 vAgiKind;
#include <clipping_planes_pars_vertex>
void main() {
	vec4 mvPosition = modelViewMatrix * vec4( position, 1.0 );
	vAgiAt = ( modelMatrix * vec4( position, 1.0 ) ).xyz;
	vAgiOut = - normalize( mat3( modelMatrix ) * normal );
	vAgiPlace = agiView.xy;
	vAgiKind = agiView.zw;
	vAgiTint = agiTint;
	gl_Position = projectionMatrix * mvPosition;
	#include <clipping_planes_vertex>
}
`;

export const VIEW_FRAGMENT = `
varying vec3 vAgiAt;
varying vec3 vAgiOut;
varying vec2 vAgiPlace;
varying vec3 vAgiTint;
flat varying vec2 vAgiKind;
#include <clipping_planes_pars_fragment>
float agiRnd( vec2 p ) { p = fract( p * vec2( 0.1031, 0.1030 ) ); p += dot( p, p.yx + 33.33 ); return fract( ( p.x + p.y ) * p.x ); }
float agiSoft( vec2 p ) {
	vec2 i = floor( p ), f = fract( p );
	f = f * f * ( 3.0 - 2.0 * f );
	return mix( mix( agiRnd( i ), agiRnd( i + vec2( 1.0, 0.0 ) ), f.x ), mix( agiRnd( i + vec2( 0.0, 1.0 ) ), agiRnd( i + 1.0 ), f.x ), f.y );
}
// Roofs of one row of the town: how far under its skyline (over 0: in a building), and its lit windows.
vec2 agiTown( float turn, float up, float count, float seed, float low, float high ) {
	float at = turn * count, cell = floor( at ), roof = mix( low, high, agiRnd( vec2( cell, seed ) ) );
	// Some have a chimney.
	float stack = step( 0.72, agiRnd( vec2( cell, seed + 7.0 ) ) ) * step( abs( fract( at ) - 0.3 ), 0.07 );
	roof += stack * 0.05;
	vec2 grid = vec2( fract( at ) * 6.0, up * count * 1.6 ), pane = abs( fract( grid ) - 0.5 );
	float lit = step( 0.62, agiRnd( floor( grid ) + vec2( cell * 9.0, seed ) ) ) * step( pane.x, 0.26 ) * step( pane.y, 0.3 ) * step( up, roof - 0.03 );
	return vec2( roof - up, lit * ( 1.0 - stack ) );
}
void main() {
	#include <clipping_planes_fragment>
	vec3 way = normalize( vAgiAt - cameraPosition );
	float turn = atan( way.x, way.z ) / 6.2831853 + 0.5, up = way.y / max( length( way.xz ), 0.05 );
	float kind = vAgiKind.x, frosted = vAgiKind.y;
	vec3 color = vec3( 0.0 );
	if ( kind < 2.5 || ( kind > 3.5 && kind < 4.5 ) ) {
		vec3 low = vec3( 0.58, 0.72, 0.8 ), high = vec3( 0.16, 0.36, 0.64 ), far = vec3( 0.4, 0.51, 0.57 ), near = vec3( 0.2, 0.27, 0.31 ), lamp = vec3( 0.28, 0.36, 0.4 );
		if ( kind > 3.5 ) { low = vec3( 0.42, 0.46, 0.48 ); high = vec3( 0.34, 0.38, 0.41 ); far = vec3( 0.4, 0.44, 0.46 ); near = vec3( 0.33, 0.37, 0.39 ); lamp = near; }
		else if ( kind > 1.5 ) { low = vec3( 0.035, 0.05, 0.1 ); high = vec3( 0.006, 0.01, 0.03 ); far = vec3( 0.014, 0.02, 0.042 ); near = vec3( 0.005, 0.007, 0.014 ); lamp = vec3( 0.85, 0.52, 0.16 ); }
		else if ( kind > 0.5 ) { low = vec3( 0.86, 0.34, 0.11 ); high = vec3( 0.12, 0.08, 0.2 ); far = vec3( 0.3, 0.13, 0.12 ); near = vec3( 0.06, 0.035, 0.05 ); lamp = vec3( 0.9, 0.5, 0.15 ); }
		if ( frosted > 0.5 ) color = mix( low, high, 0.25 + 0.3 * vAgiPlace.y ) * 1.05;
		else {
			color = mix( low, high, clamp( up * 1.5, 0.0, 1.0 ) );
			if ( kind > 1.5 && kind < 2.5 ) {
				vec2 sky = vec2( turn * 260.0, up * 42.0 );
				float star = agiRnd( floor( sky ) );
				color += step( 0.965, star ) * smoothstep( 0.22, 0.0, length( fract( sky ) - 0.5 ) ) * vec3( 0.75, 0.82, 1.0 ) * fract( star * 91.0 );
			} else if ( kind < 1.5 ) {
				float cloud = agiSoft( vec2( turn * 34.0, up * 7.0 ) ) * 0.65 + agiSoft( vec2( turn * 80.0, up * 17.0 ) ) * 0.35;
				color = mix( color, mix( low, vec3( 1.0 ), kind > 0.5 ? 0.15 : 0.75 ), smoothstep( 0.5, 0.78, cloud ) * smoothstep( 0.02, 0.3, up ) * 0.75 );
			}
			vec2 town = agiTown( turn, up, 90.0, 3.0, 0.05, 0.17 );
			if ( town.x > 0.0 ) color = mix( far, lamp, town.y * ( kind < 0.5 ? 0.12 : 0.3 ) );
			town = agiTown( turn, up, 41.0, 11.0, -0.05, 0.11 );
			if ( town.x > 0.0 ) color = mix( near, lamp, town.y * ( kind > 0.5 && kind < 1.5 ? 0.5 : 0.8 ) );
			// Down in the street.
			color *= 1.0 - 0.55 * smoothstep( -0.05, -0.9, up );
		}
	} else if ( kind < 3.5 ) {
		// The wall across a narrow yard, lit from above.
		vec3 at = vAgiAt + way * ( 2.4 / max( dot( way, vAgiOut ), 0.05 ) );
		vec2 brick = vec2( dot( at, vec3( vAgiOut.z, 0.0, - vAgiOut.x ) ), at.y ) / vec2( 0.24, 0.08 );
		brick.x += 0.5 * mod( floor( brick.y ), 2.0 );
		vec2 joint = step( vec2( 0.06, 0.14 ), fract( brick ) );
		color = mix( vec3( 0.12, 0.11, 0.1 ), vec3( 0.2, 0.085, 0.055 ) * ( 0.75 + 0.5 * agiRnd( floor( brick ) ) ), joint.x * joint.y );
		if ( frosted > 0.5 ) color = vec3( 0.19, 0.11, 0.08 );
		color *= 0.45 + 0.5 * smoothstep( -1.0, 3.5, at.y - vAgiAt.y + 1.0 );
	}
	gl_FragColor = vec4( color * vAgiTint, 1.0 );
	#include <colorspace_fragment>
}
`;
