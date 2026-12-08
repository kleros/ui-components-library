# Changelog

Notable changes to `@kleros/ui-components-library`, for the apps that consume it. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow [Semantic Versioning](https://semver.org/).

Every pull request that changes what a consumer sees adds its entry under **Unreleased**. A release moves those entries under a new heading with the version and date and leaves **Unreleased** in place, empty, for the next changes.

## [Unreleased]

### Breaking changes

None in the API: no component, prop or type is removed. Some behaviour changes can still affect an app, each described below:

- BigNumberField: blur reports a `-`, `.` or `-.` it empties to `onChange` as 0, so a parent that passes `onChange`'s value back shows `0` there (**Fixed**).
- BigNumberField: a number outside `minValue` and `maxValue`, such as one a parent sets, fails validation on blur, which turns the border red (**Fixed**).
- BigNumberField: when `onChange` throws for a typed number, the field rejects the number and the error reaches the app, where it was logged (**Fixed**).
- DropdownSelect: picking the option that is already selected no longer calls `callback` (**Changed**).
- RadioGroup and CustomRadio: Enter on a radio submits its form (**Changed**).
- Modal: `style`, `id` and the other props it passes on reach only the overlay (**Changed**).
- CustomRadio: the options sit in a `display: contents` element, so a child selector such as `[role="radiogroup"] > label` no longer matches them (**Fixed**).
- The stylesheet no longer defines `.container` and 19 other utilities that no component used (**Fixed**).

### Added

- BigNumberField: `onValueChange`, called when the value changes with the same number as `onChange`, or with `null` when the input holds none: when it is emptied (where `onChange` gets 0) or holds only `-`, `.` or `-.`. A field controlled through it can tell a cleared input from a typed 0, and stays empty when cleared instead of showing 0. While the field holds only `-`, `.` or `-.`, such a parent already holds an empty value, so setting it empty again keeps that text: remount the field with a `key` to clear it. `onChange` is unchanged ([#97](https://github.com/kleros/ui-components-library/issues/97)).
- BigNumberField: `value={null}` empties a controlled field, like `value=""`. It threw a TypeError before. Code that passes `value` is unaffected by the wider type. Code that reads the type back through `React.ComponentProps<typeof BigNumberField>` now sees `null` in it and may need a check; [semver-ts](https://www.semver-ts.org/formal-spec/1-definitions.html) does not count types built with `typeof` as part of a package's API ([#97](https://github.com/kleros/ui-components-library/issues/97)).
- DropdownSelect and DropdownCascader: `buttonClassName` styles the trigger button, for example `buttonClassName="w-full"` to make it as wide as the field. `className` still styles the outer wrapper ([#105](https://github.com/kleros/ui-components-library/issues/105)).
- DropdownSelect: `selectionMode="multiple"` lets the user pick several items. The list stays open while they pick, `callback` gets the selected items in the order they were picked, and `value`, `defaultValue` and `onChange` take arrays of keys. `selectedKey`, `defaultSelectedKey` and `onSelectionChange` don't apply there, and the types reject them. With several items picked, the button lists their texts, cut with an ellipsis when they don't fit, and hovering over them shows them in full. Selected rows have the 3px left border of a single selection, and since several can be selected, the row with keyboard focus also gets an outline. In a form, `isRequired` asks for at least one item and `name` submits every selected key, and a reset passes `callback` the items of `defaultValue`, or none. A single selection's `callback` takes an item, so a reset that clears it doesn't call `callback`, as before: `onSelectionChange` and `onChange` get `null` ([#106](https://github.com/kleros/ui-components-library/issues/106)).
- Slider: each part has a `data-slot` attribute named like its id: `slider-track`, `slider-fill`, `slider-thumb`, `slider-label` (the value above the thumb), `slider-left-label` and `slider-right-label`. Style the parts through it, such as `[&_[data-slot=slider-label]]:font-semibold`, rather than through the ids, which repeat when a page has several sliders. The ids stay, so selectors such as `[&_#slider-label]` keep working. The thumb never had its `slider-thumb` id: react-aria drops it ([#111](https://github.com/kleros/ui-components-library/issues/111)).

### Changed

- The bundled react-aria-components is 1.20.0, up from 1.7.1, and the dependency range is `~1.20.0`. The library bundles it, so this is the version apps run, and the range gives them the types of the same version. Its bundled copy is patched to keep 1.7.1's handling of overlays that apps open on top of a Modal or popover, such as a wallet modal or a toast: the page behind is hidden with `aria-hidden` rather than made `inert`, closing the overlay leaves alone an `inert` the app set itself, and the click that closes a dismissable Modal still reaches what it lands on. Apps may notice:
  - DropdownSelect: picking the option that is already selected no longer calls `callback` or `onSelectionChange`. They run when the selection changes, like a native `<select>`'s `change` event.
  - DropdownSelect and DropdownCascader: react-aria's `value` and `onChange` take effect, as does `defaultValue` with `selectionMode="multiple"`. Their types already allowed them, but react-aria 1.7.1 ignored them. A single selection still ignores `defaultValue`, as before, though its type accepts it; `defaultSelectedKey` sets its default.
  - Modal: `style`, `id`, `data-*` attributes and the other props it passes on reach only the overlay, the backdrop that fills the screen. Before, the modal element inside it got them too, so an `id` appeared twice. `className` still styles the dialog.
  - Checkbox and Switch: react-aria handles a click on the label instead of the browser forwarding it to the input. Real clicks work as before. `@testing-library/user-event` before 14.6, as bundled in Storybook 8's `@storybook/test`, sends 0×0 pointer events, which react-aria reads as a screen reader's and ignores on the label, so such a test should click the control (`getByRole("checkbox")`).
  - RadioGroup and CustomRadio: pressing Enter on a radio submits the form it is in, as it already did on a Checkbox or Switch.
  - RadioGroup: when a click submits a form in which the group is invalid, react-aria focuses its first radio but no longer shows the focus ring ([react-spectrum#10751](https://github.com/adobe/react-spectrum/issues/10751)). Submitting with the keyboard still shows it.
  - Button: `onClick` also runs when the button is pressed with the keyboard, not only when it is clicked. `onPress` remains the handler to use.
  - Checkbox, Switch, TextField, NumberField and Modal call a caller's `onClick`, which react-aria 1.7.1 dropped. More generally, DOM event handlers such as `onMouseEnter` or `onPointerDown`, and attributes such as `dir`, `lang` or `hidden`, now reach the component's element; a disabled Button still fires its pointer and mouse enter and leave events.
  - Modal and the popovers: while one is open, react-aria keeps the scrollbar's space with `scrollbar-gutter` rather than padding. In Chromium, on a page that styles its scrollbar with `::-webkit-scrollbar`, the content shifts by the scrollbar's width while the overlay is open.
  - DatePicker: clearing a segment no longer calls `onChange` with `null`.
  - NumberField: a disabled field is left out of its form's data, as a disabled native input is.

### Deprecated

- Slider: the parts' fixed ids, `slider-track`, `slider-fill`, `slider-label`, `slider-left-label` and `slider-right-label`. They repeat when a page has several sliders, which is invalid HTML. Style the parts through their `data-slot` attributes instead; the next major removes the ids ([#111](https://github.com/kleros/ui-components-library/issues/111)).

### Fixed

- BigNumberField: typing `.` or `-.` keeps that text instead of showing `NaN`, so `.5` gives 0.5. Before, an uncontrolled field got stuck on `NaN`, and in a controlled field the `.` disappeared when the NaN echoed back, so `.5` gave 5. A parent that passes the value back later, from an effect or a transition, can still lose the leading `.`. From that text, the arrow keys, the wheel and the stepper buttons now step from empty. `onChange` still gets NaN for that text, until a digit follows. Blur empties the field and reports it as emptied: `onChange` gets 0 and `onValueChange` gets `null`. `validate` gets `null`, as for any empty field, where it got NaN, and then the number the parent answers with, such as that 0 passed back (related to [#97](https://github.com/kleros/ui-components-library/issues/97)).
- BigNumberField: typing `.` over a selection that holds the decimal point replaces it. Before, the `.` was ignored, so selecting `2.7` and typing `.5` gave 5. As for any leading `.`, `onChange` gets NaN until the `5` follows.
- BigNumberField: blur also empties a lone `-` and reports it the same way. Before, the `-` stayed and passed a required field's check, while a parent wired through `onChange` kept the previous number. A required field left empty by blur shows its error, after a `-`, `.` or `-.` alike. A parent wired through `onChange` that passes the 0 back shows it, even one that held 0 already, as after a `-` typed over its 0.
- BigNumberField: a typed `-`, `.` or `-.` survives a re-render of a parent that builds its value on every render, as in `value={new BigNumber(amount)}`, while that value holds no number, such as the NaN that `onChange` reported for `.`. Before, the re-render emptied the field, so `.5` gave 5. A number given again still replaces the text, as before: the field can't tell a parent that still holds 12 from one that sets 12 again, so `-5` typed over 12 still gives 125 if the parent re-renders between the keys. For the same reason, such a parent can't empty a `.` or `-.` by setting its amount to `""`: `new BigNumber("")` is the NaN it already holds, so the text stays, and blur then reports it as 0. A parent that passes the amount as a string can, or one can remount the field with a `key`.
- BigNumberField: when `onChange` throws for a typed number, the field rejects it: the text stays as it was, `onValueChange` isn't called, and the error reaches the app, as one thrown for a stepper's number always has. A parent wired through `onChange` keeps its value then, so the field shows the value a form would submit. Before, the error was logged as a parsing error, and the field kept the text but dropped its number, so blur emptied it. When `onChange` throws for a text that holds no number, the NaN of `.` or `-.`, the 0 of an emptied input or the 0 that blur reports, the field takes the text, still calls `onValueChange`, and logs the error as `Error in BigNumberField onChange` rather than throwing it, since an `onChange` that runs viem's `parseUnits` throws for `.`. An error thrown by `onValueChange` is not caught.
- BigNumberField: validation checks `minValue` and `maxValue`. Typing and the steppers keep a number within them, but a value set from outside need not be, such as the 0 a parent wired through `onChange` passes back after blur empties a `.` in a field with `minValue="1"`, and neither need a number typed before the range narrowed. Such a number fails validation where it runs, as on blur: the border turns red, and `showFieldError` shows "Value must be greater than or equal to 1." or "Value must be less than or equal to …". A message from `validate` takes precedence. Before, such a number passed.
- BigNumberField: the arrow keys, the wheel and the stepper buttons keep the number within `minValue` and `maxValue`, as react-aria's NumberField does. Before, a step from empty or from a number outside them could land outside them: with `minValue="5"`, ArrowUp in an empty field gave 1. Home and End, which set the field to `minValue` or `maxValue`, also validate it now, as the arrow keys do, so they clear an error that no longer applies.
- BigNumberField: ⌘A, ⌘C, ⌘V and ⌘X work on macOS. Only their Ctrl versions did.
- BigNumberField: a value set from outside after blur formatted the text, such as a reset to `""`, leaves the field unformatted. Before, the field kept treating its text as formatted: a pasted `1,5` read the comma as a group separator and gave 15 where a fresh field rejects it, and the idle formatting skipped every value set afterwards.
- NumberField: a read-only field no longer shows its stepper buttons on hover; BigNumberField already hid them. The buttons were disabled, so they could not change the value. A read-only or disabled field also no longer fills its background on hover, as BigNumberField doesn't (related to [#98](https://github.com/kleros/ui-components-library/issues/98)).
- CustomRadio: arrow keys pressed in a control inside the group, such as a TextField or BigNumberField next to the options, a DropdownSelect or a native select, stay with that control: they move a field's caret or value, or open a dropdown's list. Before, the group took them: it moved the selection, which could unmount the control, and cancelled the key. The options now sit in a `display: contents` element, so the group still lays them out, but a child selector such as `[role="radiogroup"] > label` no longer matches them ([#109](https://github.com/kleros/ui-components-library/issues/109)).
- The stylesheet no longer defines utilities that only the stories and tests used: `.container` (a max-width per breakpoint), `.collapse` (`visibility: collapse`), `.w-auto`, `.w-20`, `.p-2`, `.pb-2`, `.ease-out`, `.fill-white`, `.text-red-500`, `.ring-2`, `.ring-offset-2`, `.ring-klerosUIComponentsPrimaryBlue`, and fixed widths and heights such as `.w-[500px]`. They styled any app element that had one of those class names. Tailwind now scans only the components ([#110](https://github.com/kleros/ui-components-library/issues/110)).
- DropdownSelect and DropdownCascader: a long selected text stays on one line inside the bordered button, cut with an ellipsis, and the arrow, icon and dot keep their size. Before, the text wrapped onto a second line, and a long word such as an address ran past the border. The button is also never wider than its field: in a field narrower than 240px it shrinks instead of overflowing ([#105](https://github.com/kleros/ui-components-library/issues/105)).
- DropdownSelect: the list shows long options in full, breaking long words, and is never narrower than the bordered button ([#105](https://github.com/kleros/ui-components-library/issues/105)).
- DropdownSelect: with `simpleButton`, a selected text too long for the button stays on one line, cut with an ellipsis, and the arrow keeps its size. Before, the text wrapped onto as many lines as it took, a long word such as an address ran past the button, and in a narrow column the arrow shrank to a few pixels. The button is as wide as before.
- DropdownCascader: the confirm button wraps a label wider than the list, such as a long court name on a phone, where the list is 240px wide, and breaks a word longer than a line, such as an address. Before, the list cut off both ends of the button.
- Slider: each slider's input is named after its own `aria-label` or `aria-labelledby`. Before, the value label and the captions under the track were react-aria labels with fixed ids, so every input on a page was named after the first slider's value label and value, and the `aria-label` passed had no effect: two sliders labelled "A" and "B" were both read as "400 $M 400". They are now plain `<label>` elements that label nothing, so an app's `label` styles still apply. A slider without `aria-label` or `aria-labelledby` has no name of its own: Chrome and Firefox read its captions, and react-aria warns on every render in development ([#111](https://github.com/kleros/ui-components-library/issues/111)).
- Slider: screen readers announce the formatter's text as the value, such as `0.005 ETH` where they read `5,000,000,000,000,000` before. The value label above the thumb is hidden from them, since the input announces the same text ([#111](https://github.com/kleros/ui-components-library/issues/111)).
- Slider: the captions under the track are read as their text. They were named "min-label" and "max-label" ([#111](https://github.com/kleros/ui-components-library/issues/111)).
- Slider: the thumb glows, as a focused input does, while it has keyboard focus. Before, nothing showed which slider had focus.

## [3.10.0] - 2026-10-15

### Breaking changes

None.

### Added

- Theme: ten colours from kleros-v2, in light and dark and as Tailwind utilities: `DarkPurple`, `VioletPurple`, `LavenderPurple`, `WhiteLowOpacitySubtle`, `WhiteLowOpacityStrong`, `BlackLowOpacity`, `SkeletonBackground`, `SkeletonHighlight`, `PaleCyan`, `LimeGreen` ([#93](https://github.com/kleros/ui-components-library/issues/93)).

### Changed

- DropdownSelect and Tabs call a caller's `onSelectionChange`, and Slider calls a caller's `onChange`. These props were accepted but ignored before ([#90](https://github.com/kleros/ui-components-library/issues/90)).
- Tabs: `defaultSelectedKey` selects that tab. Before, it only moved the underline ([#90](https://github.com/kleros/ui-components-library/issues/90)).
- FileUploader: the info icon uses the message's text colour, and every message icon is centred on the first line of the message. The message text sits 1px lower ([#92](https://github.com/kleros/ui-components-library/issues/92)).

### Fixed

- DropdownSelect and DropdownCascader keep a caller's `aria-label` instead of replacing it with "Select", and no longer repeat a visible label in the accessible name ([#96](https://github.com/kleros/ui-components-library/issues/96)).
- Tabs: the underline, label colour and icon follow the selected tab for default, controlled and clicked selection ([#90](https://github.com/kleros/ui-components-library/issues/90)).
- DropdownCascader: changing a controlled `selectedKey` moves the highlighted item in the open tree ([#90](https://github.com/kleros/ui-components-library/issues/90)).
- BigNumberField: a controlled field keeps the text being typed when its value echoes back through `onChange` (`1.05`, Backspace gives `1.0`), and `value=""` shows an empty field instead of `NaN` ([#97](https://github.com/kleros/ui-components-library/issues/97)).
- Timeline and CustomTimeline: the bullet is centred on its title, there is no connector above the first bullet, and the bullet stays centred when the title wraps or resizes ([#100](https://github.com/kleros/ui-components-library/issues/100)).
- FileViewer: the scroll container uses the library's thin scrollbar ([#94](https://github.com/kleros/ui-components-library/issues/94)).

## [3.9.0] - 2026-08-31

Earlier releases are recorded only as git tags; see the [tags](https://github.com/kleros/ui-components-library/tags).

[Unreleased]: https://github.com/kleros/ui-components-library/compare/v3.10.0...HEAD
[3.10.0]: https://github.com/kleros/ui-components-library/compare/v3.9.0...v3.10.0
[3.9.0]: https://github.com/kleros/ui-components-library/releases/tag/v3.9.0
