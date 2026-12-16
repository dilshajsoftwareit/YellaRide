# Premium redesign: what changed

Direction: keep the Drivio blue identity, add a prestige layer (deep-navy "ink" surfaces with champagne-gold accents for money, rewards and tiers), glass cards with a light sheen, gradient buttons with soft glow, and a floating dark tab bar. No screens were removed and no logic was changed.

## Design system (cascades to every screen)
- `theme/colors.ts`: deeper navy text/scene, brighter cobalt primary, new tokens `ink*`, `gold*`, `onInk*`, `nav*`, `hairlineTop` (light and dark palettes).
- `theme/spacing.ts`: larger radii (cards 28, hero 32), 56px buttons, layered navy shadows.
- `theme/typography.ts`: heavier display/number weights, tighter tracking, tabular numerals.
- `GlassSurface`: top sheen + hairline highlight; new `ink` variant (`<Card ink>`) = navy gradient, glow orbs, gold border.
- `AppButton`: gradient fill, top gloss, glow shadow; new `gold` variant.
- `GlassTabBar`: floating navy bar, gradient glowing active orb.
- `IconBadge` (new `gold` tone), `ProgressBar` (new `gold` tone), `StatTile`, `ScreenHeader`, `SectionHeader`, `TextField`, `ListRow`, `GlassSegmented` (gradient thumb), `BarChart` (gradient bars), `GlassBackground` (richer aurora with warm gold orb).
- `ReferenceArtwork`: old black/yellow raster art replaced by a vector night-city scene (gold moon, glowing route, car). Same props, so every call site upgraded.
- `DriverWordmark` + new `LogoMark` (gradient app mark).

## Reworked screens
Splash (animated), Loading, Welcome (3 slides), Login, Home (navy earnings hero with Go online inside), Wallet home, Earnings, Account (navy driver card), Streaks (navy hero + gold milestones), Safety centre, Active trip, Ride request (fare hero), Trip completed, KYC approved.

All other screens inherit the new tokens and components automatically.

## Checks run
`tsc --noEmit` clean, `eslint src` clean, `jest` 26 suites / 163 tests pass.
