// Post: bloom that only wakes with the haunt (day stays clean, night glows), filmic tone mapping, a colour grade
// that moves with the haunt, and a vignette that closes in after dark. The composer takes over rendering
// (priority 1), so tone mapping lives here instead of on the renderer. The grade and the vignette merge into
// the tone-mapping pass: no extra draw. The trailer's lightning frame rides on the grade too (trailerFx.flash).
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Bloom, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing'
import { Effect, ToneMappingMode, type BloomEffect, type VignetteEffect } from 'postprocessing'
import { Uniform } from 'three'
import { env, lerp, smoothstep, duskK, trailerFx } from './env'

/**
 * Day: a little warmth in the highlights and a touch of colour, so the sun reads as late and golden, never
 * bleached. Dusk: a rose cast that crests halfway. Night: shadows sink toward indigo while the lamps and the
 * fire keep their amber, with a little more contrast, so the warm things are what you see first.
 */
const GRADE = /* glsl */ `
  uniform float uHaunt;
  uniform float uDusk;
  uniform float uFlash;
  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    vec3 c = inputColor.rgb;
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c = mix(vec3(l), c, mix(1.07, 1.1, uHaunt));
    // moonlight on a blue thing must not go electric: rein in only the cold, over-saturated end at night
    float cold = smoothstep(0.0, 0.35, c.b - max(c.r, c.g));
    c = mix(c, mix(vec3(l), c, 0.62), cold * uHaunt);
    c *= mix(vec3(1.0), vec3(1.035, 1.0, 0.95), (1.0 - uHaunt) * smoothstep(0.08, 0.6, l));
    c *= mix(vec3(1.0), vec3(1.05, 0.97, 0.95), uDusk);
    float shade = 1.0 - smoothstep(0.03, 0.32, l);
    c *= mix(vec3(1.0), vec3(0.93, 0.94, 1.08), shade * uHaunt);
    c *= mix(vec3(1.0), vec3(1.06, 1.0, 0.9), smoothstep(0.3, 0.85, l) * uHaunt);
    c = 0.18 * pow(max(c, vec3(0.0)) / 0.18, vec3(mix(1.0, 1.07, uHaunt)));
    // lightning: the frame goes cold and blown, the shapes kept by their own light, brightest from the sky down
    float lf = dot(c, vec3(0.2126, 0.7152, 0.0722));
    vec3 strike = vec3(0.68, 0.79, 1.0) * (0.12 + 3.0 * lf) * (0.75 + 0.45 * uv.y);
    c = mix(c, strike, uFlash * 0.92);
    outputColor = vec4(c, inputColor.a);
  }
`

class GradeEffect extends Effect {
  constructor() {
    super('GradeEffect', GRADE, {
      uniforms: new Map<string, Uniform<number>>([
        ['uHaunt', new Uniform(0)],
        ['uDusk', new Uniform(0)],
        ['uFlash', new Uniform(0)],
      ]),
    })
  }
}

export function Post() {
  const bloom = useRef<BloomEffect>(null)
  const vignette = useRef<VignetteEffect>(null)
  const grade = useMemo(() => new GradeEffect(), [])
  useFrame(() => {
    const h = env.haunt
    const k = smoothstep(0.08, 0.9, h)
    if (bloom.current) bloom.current.intensity = lerp(0.08, 1.25, k)
    if (vignette.current) {
      vignette.current.darkness = lerp(0.28, 0.5, k)
      vignette.current.offset = lerp(0.34, 0.27, k)
    }
    const u = grade.uniforms
    const hu = u.get('uHaunt')
    const du = u.get('uDusk')
    if (hu) hu.value = smoothstep(0.15, 0.95, h)
    if (du) du.value = duskK(h)
    const fu = u.get('uFlash')
    if (fu) fu.value = trailerFx.flash
  })
  return (
    <EffectComposer multisampling={4}>
      <Bloom ref={bloom} mipmapBlur luminanceThreshold={0.92} luminanceSmoothing={0.25} radius={0.72} levels={6} intensity={0} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <primitive object={grade} />
      <Vignette ref={vignette} offset={0.32} darkness={0.4} eskil={false} />
    </EffectComposer>
  )
}
