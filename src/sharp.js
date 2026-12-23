// Low graphics on phones: the 3D view is drawn at a lower resolution, then this pass scales it up to the
// full screen with a light sharpening filter (each pixel is pushed away from its four neighbours, limited
// to their range so edges don't ring) and applies the tone mapping. It costs one cheap full-screen pass
// and looks far crisper than letting the browser stretch a small canvas.
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export class SharpOutput extends OutputPass {
  constructor(amount = 0.55) {
    super();
    this.uniforms.texel = { value: [1 / 1024, 1 / 512] };
    this.uniforms.sharp = { value: amount };
    this.material.uniforms = this.uniforms;
    this.material.fragmentShader = this.material.fragmentShader
      .replace('uniform sampler2D tDiffuse;', 'uniform sampler2D tDiffuse;\n\t\tuniform vec2 texel;\n\t\tuniform float sharp;')
      .replace('gl_FragColor = texture2D( tDiffuse, vUv );', `vec4 c = texture2D( tDiffuse, vUv );
			vec3 n = texture2D( tDiffuse, vUv + vec2( 0.0, texel.y ) ).rgb, s = texture2D( tDiffuse, vUv - vec2( 0.0, texel.y ) ).rgb;
			vec3 e = texture2D( tDiffuse, vUv + vec2( texel.x, 0.0 ) ).rgb, w = texture2D( tDiffuse, vUv - vec2( texel.x, 0.0 ) ).rgb;
			vec3 lo = min( min( n, s ), min( e, w ) ), hi = max( max( n, s ), max( e, w ) );
			vec3 sh = c.rgb + ( 4.0 * c.rgb - n - s - e - w ) * sharp * 0.25;
			gl_FragColor = vec4( clamp( sh, min( lo, c.rgb ), max( hi, c.rgb ) ), 1.0 );`);
    this.renderToScreen = true;
  }
  setSource(w, h) { this.uniforms.texel.value = [1 / w, 1 / h]; }
}
