// Draw distance. On the lower graphics levels nothing is drawn past VIEW.d metres, and a haze in the
// colour of the sky's horizon closes in over the last half of that distance, so the edge reads as
// distance, not as things popping in. The weather fog is kept: the haze is laid over it.
//
// three.js gives a material either fog density or a near/far range, never both, so the distance
// travels inside the density uniform: whole number = distance in 50 m steps, fraction = the real
// density (always < 1). A material with NO_VIEW_HAZE defined (the far hills) only gets the weather fog.
import * as THREE from 'three';

export const VIEW = { d: 0, base: 0, scale: 1 };   // d = metres in use (0: no limit), base = the level's setting, scale = the governor's cut

THREE.ShaderChunk.fog_fragment = /* glsl */`#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogD = fract( fogDensity ), fogView = floor( fogDensity ) * 50.0;
    float fogFactor = 1.0 - exp( - fogD * fogD * vFogDepth * vFogDepth );
    #ifndef NO_VIEW_HAZE
      if ( fogView > 0.0 ) fogFactor = max( fogFactor, smoothstep( fogView * 0.45, fogView * 0.94, vFogDepth ) );
    #endif
  #else
    float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
  #endif
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`;

/** the density uniform's value: real density with the draw distance packed in front */
export const packFog = (density) => Math.min(0.999, density) + (VIEW.d > 0 ? Math.round(VIEW.d / 50) : 0);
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
