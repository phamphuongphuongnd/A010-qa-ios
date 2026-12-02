# src/theme — Terpbook theme (owner 1D)

Tokens are read from `design/design-tokens.json` (a copy of the design system's tokens.json; equal to the CSS of
`design/terpbook-hifi-mockup.html`, checked by `__tests__/tokens.test.ts`). Never type a colour by hand.

- `useTheme()` → `{ scheme, dark, colors, type, space, radius, size, shadows }`
  - `colors`: camelCase token names — `surface, surfaceRaised, surfaceSunken, scrim, line, lineStrong, ink, inkMuted,
    inkFaint (disabled only), brand, brandPressed, brandSoft, onBrand, onBrandSoft, focus, inverseSurface, inverseInk,
    inverseAccent, danger, onDanger, status{Draft,Sent,Warn,Paid,Alert,Portal}{Fg,Bg}, agency{Blue…Slate}, chart1099,
    chartW2, paper, paperInk, paperMuted, paperLine` (usage notes in the JSON).
  - `type`: `display, titleLg, title, headline, body, bodyStrong, callout, label, caption, overline, amountXl, amountLg,
    amount` (IBM Plex Sans, tabular numbers everywhere). `font(weight, size, lineHeight, letterSpacingEm)` for one-offs.
  - `space[1|2|3|4|5|6|8|10]`, `radius.xs|sm|md|lg|xl|pill`, `size.touch|buttonPrimary|button|input|tabbar|contentMax`,
    `shadows.card|raised|sheet` (CSS strings for `boxShadow`).
- Agency colours: DB stores `'blue' … 'slate'` (`AGENCY_COLORS`); `colors[agencyColorKey(c)]` (unknown → slate).
- `ThemeProvider preference="system|light|dark"` forces a subtree. `withAlpha(hex, a)`, `contrastRatio(a, b)`.
- **Stored preference** (`@/theme/preference`, opens the DB so it is not in the index): `AppThemeProvider` (root),
  `useThemePreference()`, `setThemePreference('system'|'light'|'dark')` → settings.theme (default system),
  `SystemBars` (status bar, Android navigation bar buttons on the activity AND Sheet/Dialog windows via
  `modules/system-bars`, window colour). Check on a phone: `adb shell dumpsys window windows | grep apr=`.
