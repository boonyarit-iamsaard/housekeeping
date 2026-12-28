---
name: Housekeeping
description: Neat, clean and cozy; a pale lilac desk for entries
---

# Design System: Housekeeping

This file is the authority on how the app looks. The values live in
[src/index.css](src/index.css); change both together. The approved pictures and the
history behind them are in
[docs/design/lilac-hint](../../docs/design/lilac-hint/README.md). Product facts are in
[PRODUCT.md](PRODUCT.md).

## Overview

A quiet lilac page, dark violet text, rounded letters and softly filled line icons.
Color marks where you are and what needs attention; everything else stays neutral. Light
and dark follow the system setting. There is no theme picker.

## Colors

Text meets 4.5:1 contrast. Control borders and focus rings meet 3:1.

| Role                        | Token                    | Light     | Dark      |
| --------------------------- | ------------------------ | --------- | --------- |
| Page                        | `background`             | `#f6f4fa` | `#272238` |
| Navigation, raised cells    | `card`                   | `#fcfcfe` | `#211d30` |
| Detail panel                | `surface-detail`         | `#fcfcfe` | `#312b46` |
| Sheet, field                | `surface-sheet`          | `#ffffff` | `#342e49` |
| Text                        | `foreground`             | `#29233a` | `#f3f2f0` |
| Muted text                  | `muted-foreground`       | `#625e70` | `#c2c0c4` |
| Muted fill, hover           | `muted`                  | `#edebf2` | `#403a55` |
| Line between entries        | `border`                 | `#edebf2` | `#47425a` |
| Control border              | `input`                  | `#8a7fa3` | `#9d98a8` |
| Primary, focus ring         | `primary`, `ring`        | `#5b4a86` | `#e5dcf7` |
| Text on primary             | `primary-foreground`     | `#ffffff` | `#29233a` |
| Active navigation, chip     | `secondary`              | `#e5dcf7` | `#e5dcf7` |
| Text on active navigation   | `secondary-foreground`   | `#29233a` | `#29233a` |
| Selected entry              | `selected`               | `#ebe4f9` | `#4a435f` |
| Overdue, error, delete      | `destructive`            | `#b3263e` | `#ffa3ad` |
| Text on destructive         | `destructive-foreground` | `#ffffff` | `#29233a` |
| Icon fill                   | `icon-fill`              | `#cfbdf2` | `#5d5080` |
| Icon fill, active           | `icon-fill-active`       | `#cfbdf2` | `#c3aeee` |
| Overdue folder, Stale count | `folder-overdue`         | `#f9d3d8` | `#9e6169` |
| Fixed folder                | `folder-fixed`           | `#f8e9c2` | `#7e714e` |
| Planned folder              | `folder-planned`         | `#ddd2f4` | `#7a67a2` |
| Done today folder           | `folder-done`            | `#e4e1ea` | `#4c4757` |

The folder tokens are for Today's folders, which are not built yet. Only the Stale count
uses one, in light; in dark it uses `destructive`.

### Changed from the approved pictures

- **Control border.** Light was `#a99fc0`, at most 2.5:1. Dark was `#7d7985`, 2.2:1 on a
  selected entry. The new values reach 3:1 on every surface, selected entries included.
- **Selected entry, light.** Was `#f3effb`, drawn on a white sheet. Entries sit on the
  lilac page today, where it was almost invisible.
- **Destructive, muted fill.** The pictures gave no value, so these were chosen to fit.
- **Stale count, dark.** Was `#f9d3d8`. It uses `destructive`, so late things share one red
  and no extra token is needed.

## Typography

**Nunito** for Latin letters and digits, **Anuphan** for Thai. Both are variable fonts
served by the app; never load a font from another host.

Anuphan was chosen by comparing Thai and mixed titles in rows, headings and fields. Mali,
Sarabun and IBM Plex Sans Thai Looped lost top tone marks in clipped rows. Noto Sans Thai
and its looped version kept them, but Anuphan's strokes sit closest to Nunito's and its
file is smaller.

| Use                      | Size and line         | Weight  |
| ------------------------ | --------------------- | ------- |
| Screen heading, phone    | 28px / 1.25           | 800     |
| Screen heading           | 20px, from 768px up   | 800     |
| Wordmark                 | 18px                  | 800     |
| Panel or dialog heading  | 16–20px               | 800     |
| Section heading          | 14px / 20px           | 800     |
| Entry title, phone       | 16px / 26px           | 500     |
| Entry title, table       | 14px / 22px           | 500     |
| Entry title, desktop row | 14px / 20px, one line | 500     |
| Button                   | 14px, 12px when small | 700     |
| Field label              | 14px                  | 500     |
| Navigation, sidebar      | 14px, active 700      | 600     |
| Navigation, bottom bar   | 11px, active 700      | 600     |
| Navigation, More sheet   | 16px, active 700      | 600     |
| Details, column names    | 12px / 18px           | 400–500 |

**Thai line height.** Thai stacks marks above and below its letters. Text that is
truncated or clamped needs these line heights or taller, or the marks are cut off. Check
with a title such as `เรื่องปั๊มน้ำรั่วที่ห้องน้ำ`.

## Layout

The phone layout runs below 768px, with a bottom bar and sheets. From 768px up there is a
208px sidebar, and Entry details dock beside the list when there is room.

## Elevation & Depth

Surfaces differ by color, not shadow. Only things that float have a shadow: sheets,
dialogs, popovers, the undo message and the phone's add button. `surface-detail` and
`surface-sheet` also redefine `background` for everything inside them, so rows and sticky
bars match the surface they sit on.

## Shapes

| Radius | Token         | Use                                        |
| ------ | ------------- | ------------------------------------------ |
| 4px    | `rounded`     | Entries in a calendar month cell           |
| 6px    | `rounded-sm`  | Menu options, focus outline of a title     |
| 11px   | `rounded-md`  | Controls and navigation                    |
| 14px   | `rounded-lg`  | Quick capture box, popovers, undo message  |
| 16px   | `rounded-xl`  | Dialogs                                    |
| 18px   | `rounded-2xl` | Phone sheets, the add button, sign-in card |

Chips and counts are fully round.

## Components

- **Buttons.** Primary is filled. Outline has the sheet color with a control border. Ghost
  has no box until hover.
- **Fields.** Sheet color with a control border, on every surface. Placeholders use muted
  text. A select has a muted chevron, inset as far as its text.
- **Chips.** The `tint` utility: `secondary` in light. In dark, `selected` with normal text, so a chip does not
  outshine the primary button. A notice and the selected day on the phone calendar do the
  same, because dark `secondary` equals `primary` and the focus ring.
- **Calendar.** Days outside the month recede: half-strength `muted` in light, `card` in
  dark.
- **Focus.** A 2px ring, 2px away from the control.
- **Icons.** Lucide lines. In navigation, a filled copy sits under the lines, so the fill
  never covers inner details. All and More have no fill. Today is `sun`, Inbox `inbox`,
  Calendar `calendar-days`, Future Log `telescope`, Waiting `hourglass`, Someday `cloud`,
  Stale `clock-alert`, All `list`, Areas `shapes`. A status uses the same icon as its view.
- **Navigation.** The current view has a lilac box, dark bold text and the active icon
  fill, in the sidebar, bottom bar and More sheet. More is marked when the current view is
  inside it. Inbox and Stale show their counts in round badges. In dark, the
  Inbox badge swaps its colors on the lilac box, where it would vanish.
- **Motion.** Color changes fade and sheets rise over 220ms. With reduced motion on,
  nothing animates.

## Do's and Don'ts

- **Do** use the tokens above. Don't write a color value in a component.
- **Do** say in words or with an icon anything that color says.
- **Do** compare screenshots with Thai titles when changing type or row height.
- **Don't** add a decorative color. Lilac marks the current place and actions, red marks
  what is late or destructive.
