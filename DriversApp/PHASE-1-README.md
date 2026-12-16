# YellaRide Driver — Redesign Phase 1 (Design system + core motion)

Copy the `src/` folder from this zip over `DriversApp/src/`. Overwrite when asked.
No new packages are needed; everything uses dependencies already in package.json.

## Files

| File | Status | What changed |
|---|---|---|
| src/theme/colors.ts | replaced | Exact brief palette: Electric Blue #1264E8, Deep Blue, Sky Blue, Arctic White, Ice Blue, Dark Navy text, Success/Warning/Error. Separately designed dark theme (#0B1220 / #121E30 / #1A2940, primary #4B91FF). "Ink" hero cards are now a premium blue gradient. **All old keys kept**, plus 7 new tokens (primaryBright, primaryGlow, premiumGradient×3, buttonSheen, shadowTint). |
| src/theme/spacing.ts | replaced | Radii aligned to the brief (buttons 12–16, cards 20, hero 28). Real shadow levels (sm/md/lg) plus a blue `glow` and new `getElevation(colors)` that adapts to dark mode. Button height 52 → 56. |
| src/theme/motion.ts | **new** | Shared durations, easings, spring presets, press scales, `stagger()`, `makeEnter()`, `loopPulse()`. Built on the Animated API you already use. |
| src/theme/typography.ts | edited | Added `overline`, `button`, `buttonCompact`, `smallNumber`. Existing styles untouched. |
| src/theme/index.ts | replaced | Exports the new pieces. |
| src/hooks/useTheme.ts | replaced | Now also returns `motion`, and `elevation` is theme-aware (adds `.glow`). Same return keys as before. |
| src/utils/haptics.ts | **new** | `haptics.selection / tap / press / success / warning / error`. Safe wrapper over expo-haptics; it never throws. |
| src/components/AppButton.tsx | replaced | Spring press, gradient with top sheen, blue glow shadow, spinner cross-fade (no size jump), haptic on press, new optional `trailingIcon` and `haptic` props. All old props work unchanged. |
| src/components/glass/GlassTabBar.tsx | replaced | Sliding active pill (spring), icon lift and scale on focus, label colour cross-fade, press squish, selection haptic, soft top shadow. MainTabs needs no change. |
| src/components/glass/GlassSurface.tsx | edited | Spring press, smoother entrance curve, shadow depth by variant (tile flat, card soft, hero deeper, ink glows blue). |

Every animation checks `useReducedEffects()` and is skipped when reduced motion is on.

## After copying

```
npm run typecheck
npm test
npx expo start -c        # -c clears the cache so the new theme loads
```

Things to look at on the device:
1. Switch light ↔ dark in Settings. Both should look intentionally designed.
2. Tap between tabs. The pill should glide, and you should feel a light tick.
3. Press any primary button. It should squish, spring back, and tap the haptic.
4. Turn on Reduce Motion in phone settings. Everything should snap with no animation.

## Using the new helpers in screens (Phase 3 will do this for you)

```tsx
const { colors, elevation, motion } = useTheme();
<AppButton label="Accept ride" haptic="press" trailingIcon="ArrowRight" onPress={accept} />
<View style={[styles.card, elevation.glow]} />
haptics.success();
```
