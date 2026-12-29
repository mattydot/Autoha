// Draw distance. On the lower graphics levels nothing is drawn past VIEW.d metres, and a haze in the
// colour of the sky's horizon closes in over the last half of that distance, so the edge reads as
// distance, not as things popping in. The weather fog is kept: the haze is laid over it.
//
// three.js gives a material either fog density or a near/far range, never both, so the distance
// travels inside the density uniform: whole number = distance in 50 m steps, fraction = the real
// density (always < 1). A material with NO_VIEW_HAZE defined (the far hills) only gets the weather fog.
import * as THREE from 'three';

export const VIEW = { d: 0, base: 0, scale: 1, mist: 0 };   // d = metres in use (0: no limit), base = the level's setting, scale = the governor's cut

// The same number also carries how much ground mist there is (steps of 128), and the density as its square root.
// Mist is a layer: thick at street level, gone some 25 m up, in slow banks. What it hides is worked out along the
// line of sight, so towers stand out of it and a bridge leads up into clear air.
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying float vFogDepth; varying vec3 vFogRay;\n#endif';
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vFogDepth = - mvPosition.z; vFogRay = ( vec4( mvPosition.xyz, 0.0 ) * viewMatrix ).xyz;\n#endif';
THREE.ShaderChunk.fog_pars_fragment = THREE.ShaderChunk.fog_pars_fragment.replace('varying float vFogDepth;', 'varying float vFogDepth; varying vec3 vFogRay;');
THREE.ShaderChunk.fog_fragment = /* glsl */`#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogMist = floor( fogDensity / 128.0 ), fogPack = fogDensity - fogMist * 128.0;
    float fogD = fract( fogPack ), fogView = floor( fogPack ) * 50.0; fogD *= fogD;
    float fogFactor = 1.0 - exp( - fogD * fogD * vFogDepth * vFogDepth );
    #ifndef NO_VIEW_HAZE
    if ( fogMist > 0.5 ) { float fr = length( vFogRay ), fh = max( vFogRay.y + 2.0, 0.0 ) / 9.0, fl = fh < 0.02 ? 1.0 : ( 1.0 - exp( - fh ) ) / fh;
      vec2 fw = ( cameraPosition.xz + vFogRay.xz ) / 70.0; float bank = 0.7 + 0.3 * sin( fw.x + 1.7 * sin( fw.y * 0.7 ) ) * sin( fw.y * 1.3 + fw.x * 0.4 );
      fogFactor = 1.0 - ( 1.0 - fogFactor ) * exp( - fogMist * 0.00062 * bank * fl * max( 0.0, fr - 14.0 ) ); }
    #endif
    #ifndef NO_VIEW_HAZE
      if ( fogView > 0.0 ) fogFactor = max( fogFactor, smoothstep( fogView * 0.45, fogView * 0.94, vFogDepth ) );
    #endif
  #else
    float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
  #endif
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`;

/** the density uniform's value: real density with the draw distance packed in front */
export const packFog = (density) => Math.sqrt(Math.min(0.99, density)) + (VIEW.d > 0 ? Math.min(127, Math.round(VIEW.d / 50)) : 0) + VIEW.mist * 128;
/** set the draw distance for a graphics level (0 = no limit); the governor's cut is applied on top */
export function setView(base) { VIEW.base = base; VIEW.d = base ? Math.round(base * VIEW.scale) : 0; }
export function scaleView(k) { VIEW.scale = k; setView(VIEW.base); }
/** how far a far-off backdrop (hills, land ring) must be pulled in to sit inside the draw distance,
 * keeping its size on screen: everything is scaled towards the camera by this factor */
export function pullIn(obj, radius, cam) {
  const u = obj.userData; if (!u.home) u.home = obj.position.clone();
  const k = VIEW.d > 0 ? Math.min(1, VIEW.d * 0.9 / radius) : 1;
  obj.scale.setScalar(k); obj.position.copy(u.home).sub(cam).multiplyScalar(k).add(cam);
}
