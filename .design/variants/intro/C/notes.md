# C: Feature Presentation (round 2, ported)
Idea: a tiny ident for a toy horror film. A cream full moon rises with the house's floor plan in its craters. The party-hat lantern drops in unlit and catches, and its light blooms over the moon and the ground. The letters hop in like guests. The i's dot is a candle that catches with the lantern. Clay party-hat bats peel off the moon.
Entrance (ms):
- 0: the halo warms; the moon grows from a cream disc (clip 460) and rises (900).
- 100: the lantern drops (pop 420), plum-shaded until 300, unlit face by 520.
- 260/330/400: three bats cross the disc and peel out.
- 340+: letters hop, `--i` stagger of 64 ms in groups P·a / r / t·y / s·i / m (late); all landed by ~1.09 s.
- 720 (`--catch`): the lit face, the bloom, and the i's flame catch.
- 820: the rule draws. 920: the status line rises.
Loop: the moon and the bloom breathe, the lantern and the flames flicker, a bat crosses every 5.5 s. Status: "Reading the plan" then "Lighting the candles".
Exit (~0.7 s):
- `.out`: the veil's mask hole opens from the lantern (`--lx`/`--ly`, @property `--hole`), the moon irises to the lantern's spot and fades, the line, rule, bats and bloom let go.
- The lantern, "Party" and "sim" fly to `.wordmark__mark` and the HUD's two lines (500 glide, 60/100 ms stagger); the lantern lands with a squash (snap).
- `.landed` lets the HUD wordmark and title show; the brand fades out over the wordmark (120 ms).
Ported: the loader block is `index.html` (inline CSS + markup). `src/ui/boot.ts` has the exit and the hold: the host waits for the entrance's own animations, the guest does not. `src/index.css` and `src/ui/Hud.tsx` have the two-span wordmark, which sits out the settle and hides under the loader; the hero waits too. `src/ui/motion.ts` gains EASE_SNAP and DUR_BASE.
Weak spots: on a guest's phone, a busy main thread during the WebGL start can stall the clip-path iris, so the exit sometimes reads as a plain fade. On a phone, "sim" crosses the stepper for one frame in flight. The bloom is subtle on very bright screens.
