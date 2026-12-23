# The Kleros look

- **Colour:** `klerosUIComponents*` token classes. PrimaryText (body), SecondaryText (labels, meta), Stroke (1px
  borders), WhiteBackground (cards) on LightBackground (page), PrimaryBlue (actions, links), Success, Warning and
  Error with their `*Light` backgrounds. Statuses: `StatusBadge tone=` or `toneClasses(tone)`. No palette classes, no
  `dark:` classes and no hex: a hex value is fine in the theme file only.
- **Radius:** `rounded-base` (3px) for cards, inputs and buttons; `rounded-full` for dots, avatars and pills.
- **Spacing:** steps 0 0.5 1 2 3 4 6 8 12 16 (`gap-4` is 16px; `px` only for a 1px hairline). Inline items 2, form
  fields 4, card padding 4-6, between cards 4-6, between sections 8-12. Keep the gaps of the cards next to yours.
  Space with `Stack`, `Inline` and `Grid` `gap`, not margins on components.
- **Type:** `text-xs` 12, `text-sm` 14 (UI default), `text-base` 16, `text-lg` 18, `text-xl` 20, `text-2xl` 24 (page
  title). `font-normal` or `font-semibold`.
- **Light drawings:** keep inline SVG to about 200 shapes per screen, repeats included; at 1,400 a page stalled on load,
  on hover and on opening a dialog. Make a bigger or repeated picture an image file (`<img>`). A file can't read the
  theme's tokens: give it colours that work in light and in dark, or make one per theme and pick it with
  `useDarkMode()`.

`npm run ui:check` enforces these, and each message names what to use instead. If the scale lacks a value, use the
nearest step and say so in your summary.
