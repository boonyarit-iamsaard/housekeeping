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

| Role                           | Token                    | Light     | Dark      |
| ------------------------------ | ------------------------ | --------- | --------- |
| Page                           | `background`             | `#f6f4fa` | `#272238` |
| Navigation, raised cells       | `card`                   | `#fcfcfe` | `#211d30` |
| Detail drawer                  | `surface-detail`         | `#fcfcfe` | `#312b46` |
| Sheet, field                   | `surface-sheet`          | `#ffffff` | `#342e49` |
| Text                           | `foreground`             | `#29233a` | `#f3f2f0` |
| Muted text                     | `muted-foreground`       | `#625e70` | `#c2c0c4` |
| Muted fill, hover              | `muted`                  | `#edebf2` | `#403a55` |
| Line between entries           | `border`                 | `#edebf2` | `#47425a` |
| Control border                 | `input`                  | `#8a7fa3` | `#9d98a8` |
| Primary, focus ring            | `primary`, `ring`        | `#5b4a86` | `#e5dcf7` |
| Text on primary                | `primary-foreground`     | `#ffffff` | `#29233a` |
| Active navigation, chip        | `secondary`              | `#e5dcf7` | `#e5dcf7` |
| Text on active navigation      | `secondary-foreground`   | `#29233a` | `#29233a` |
| Selected entry                 | `selected`               | `#ebe4f9` | `#4a435f` |
| Urgent deadline, error, delete | `destructive`            | `#b3263e` | `#ffa3ad` |
| Text on destructive            | `destructive-foreground` | `#ffffff` | `#29233a` |
| Icon fill                      | `icon-fill`              | `#cfbdf2` | `#5d5080` |
| Icon fill, active              | `icon-fill-active`       | `#cfbdf2` | `#c3aeee` |
| Overdue folder, Stale count    | `folder-overdue`         | `#f9d3d8` | `#9e6169` |
| Fixed folder                   | `folder-fixed`           | `#f8e9c2` | `#7e714e` |
| Planned folder                 | `folder-planned`         | `#ddd2f4` | `#7a67a2` |
| Done today folder              | `folder-done`            | `#e4e1ea` | `#4c4757` |
| Text on a folder tab           | `folder-foreground`      | `#29233a` | `#ffffff` |
| Behind a sheet or dialog       | `scrim`                  | 40% black | 40% black |

The folder tokens color every folder. The Stale count shares the overdue one in light;
in dark it uses `destructive`.

The tab icon and the installed app's icon are a white house on the light `primary`, in both
themes. The images in `public/icons` are drawn from `public/favicon.svg`; change them together.

### Changed from the approved pictures

- **Control border.** Light was `#a99fc0`, at most 2.5:1. Dark was `#7d7985`, 2.2:1 on a
  selected entry. The new values reach 3:1 on every surface, selected entries included.
- **Selected entry, light.** Was `#f3effb`, drawn on a white sheet. Outside Today, entries
  sit on the lilac page, where it was almost invisible.
- **Folder tab text, dark.** White, because `foreground` reaches only 4.3:1 on the tabs.
  White reaches 4.8:1.
- **Destructive, muted fill.** The pictures gave no value, so these were chosen to fit.
- **Stale count, dark.** Was `#f9d3d8`. It uses `destructive` in the navigation badge so
  the count stays legible without an extra token.
- **Start of Today's folders.** The pictures start the first folder at 203px on phones and
  176px on desktop. The app starts it about 65px lower, because it also has the date chip
  and the filters. The chip and the filters share one line to keep that small.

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
| Wordmark                 | 18px, 24px signed out | 800     |
| Panel or dialog heading  | 16–20px               | 800     |
| Year in Future Log       | 18px / 28px           | 800     |
| Section heading          | 14px / 20px           | 800     |
| Entry title, phone       | 16px / 26px           | 500     |
| Entry title, table       | 14px / 22px           | 500     |
| Entry title, desktop row | 14px / 20px, one line | 500     |
| Entry title, Today       | 16px / 28px, one line | 500     |
| Entry title, Calendar    | 12px / 18px           | 500     |
| Folder tab, row detail   | 14px / 20px           | 700     |
| Folder tab, signed out   | 16px / 24px           | 800     |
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
sidebar, and Entry details open in a right-hand modal drawer so the list keeps its
full width. From 1280px up, the sidebar switches between 208px and a 56px icon rail, giving
the freed width to the page and remembering the choice on the device (or for the life of the
page if storage is blocked). Between 768px and 1279px, the sidebar rests on the 56px rail and
expands to 208px over the page above a scrim, without moving the page or changing the saved
wide-window choice.

On phones, boxes and controls are inset 12px, and headings and other loose text 16px. From
768px up, headings, controls, tables, Future Log, loading outlines, and Today's folders
share a 24px inset. The wider gutter on Today holds the selection checkboxes, so they never
move the bullets.

## Elevation & Depth

Surfaces differ by color, not shadow. Only things that float have a shadow: sheets,
dialogs, popovers, the bulk actions bar, the undo message and the phone's add button. The
undo message drops its shadow inside Entry details, where it does not float.
`surface-detail` and
`surface-sheet` also redefine `background` for everything inside them, so rows and sticky
bars match the surface they sit on.

## Shapes

| Radius | Token         | Use                                                  |
| ------ | ------------- | ---------------------------------------------------- |
| 4px    | `rounded`     | Calendar month cell entries, checkboxes              |
| 6px    | `rounded-sm`  | Menu options, title focus, marked months             |
| 11px   | `rounded-md`  | Controls, navigation, a folder's sheet               |
| 14px   | `rounded-lg`  | Quick capture box, popovers, undo, tab top           |
| 16px   | `rounded-xl`  | Dialogs, folder frame                                |
| 18px   | `rounded-2xl` | Phone sheets, detail drawer left corners, add button |

Chips and counts are fully round.

## Components

- **Buttons.** Primary is filled. Outline has the sheet color with a control border. Ghost
  has no box until hover.
- **Segmented control.** One shared control (`SegmentedControl`) handles every single-choice
  picker: All's Status filter (`All`, `Active`, `Done`, `Dropped`), Calendar's `Week | Month`,
  and Date precision in Entry details (`None (Inbox)`, `Day`, `Month`) and in the Re-date
  popover (`Day`, `Month`). It sits in a grouped `surface-sheet` track (`rounded-md`, `border`,
  `p-0.5`). Each option uses `rounded-sm` and announces its state with `aria-pressed`; the
  selected option uses `tint` with a `primary/45` border so it never looks like the primary
  button.
- **Fields.** Sheet color with a control border, on every surface. Placeholders use muted
  text. Disabled fields and buttons drop to 50% opacity; pending submits read
  `Adding…`, `Saving…`, `Deleting…`, `Signing in…`, or `Creating account…`. Errors use a soft
  `destructive` alert (`role="alert"`) with a leading warning icon while keeping the user's
  input intact. Failed actions (Capture, Entry details, Areas, bulk changes, Calendar moves,
  undo, sign-in, and sign-up) each show their own plain message and never surface raw server
  or HTTP text such as `Request failed with status 500`. Helpful field and account errors
  are kept, such as a duplicate Area name or wrong sign-in details.
- **Selects.** Built on Base UI (`Select`) with a muted chevron inset as far as its text;
  long trigger labels truncate cleanly while `"All …"` stays the first option on filters.
  The trigger opens a modal, portaled `surface-sheet` popup (`rounded-lg`, `border`,
  `shadow-lg`, `min-w-(--anchor-width)` up to `max-w-72`, `max-h-(--available-height)`
  scrolling) positioned `4px` below the trigger rather than covering it. Options use
  `rounded-sm`, Thai-safe `20px` line height, `44px` minimum height on touch (`32px` with a
  mouse), `muted` hover/keyboard highlight, and `semibold` text with a trailing `primary`
  `Check` icon for the selected option. In Entry details, property labels sit top-left with
  full-width controls directly beneath them so the eye follows one vertical rail.
- **Tooltips.** Built on Base UI (`Tooltip`), shared across the collapsed rail and its
  toggle button. Appears on hover and keyboard focus in a `surface-sheet` box (`rounded-sm`,
  `border`, `shadow-md`, `12px` weight `600`, `text-foreground`).
- **Dialogs and sheets.** On desktop, Capture opens as a `480px` upper-third dialog
  (`surface-sheet`, `rounded-xl`, shadow); on phones it opens as a bottom sheet
  (`rounded-t-2xl`) with a centered drag handle pill. Its heading names where the Entry
  will go (`Add to Today`, `Add to Waiting`, `Add to Someday`, or `Add to Inbox`). In
  both, the Title field takes focus immediately and no extra keyboard-hint footer is shown.
  Quick capture and Areas share one add box component. Context chips sit beneath the
  capture box using `tint`, starting with `Adds to` (or a muted `Adds to Inbox` badge
  when there are none). Each chip's remove button says it changes only the new Entry
  (for example, `Don't add to Work`).
- **Details drawer.** Entry details sit on `surface-detail`: a `480px` modal right-hand
  drawer from `768px` up (full height, flush right, `18px` left corners, `border-l`, over
  the scrim, sliding in from the right over 220ms and closing instantly) and full-size
  (`h-dvh`) on phones. The sticky header pairs the BuJo bullet with a quiet inline `Type` select (no
  box until hover or focus), a `·` separator, read-only `Status` text, and a close button.
  Below it, the scrollable body reads a wrapping `Title` field (heading-style on desktop,
  bordered editable box on phones; Enter never inserts a line break) and `Body`, then
  divided rows with `14px` weight `500` labels for `Date`, `Deadline`, `Area`, and `Tags`,
  followed by `Mark done` (or `Reopen`) and a 2×2 grid of `Re-date`, `Waiting`, `Someday`,
  and `Drop`. All actions scroll clear of the footer and save in one request together with
  any unsaved edits; an active status action uses `tint` with a `primary` border. `Re-date`
  opens a portaled popover stacked cleanly for narrow screens. The sticky footer holds a
  quiet `Delete` action (inline `Confirm delete` on click; placed beneath the action grid
  on phones), a ghost `Cancel`, and `Save`. Desktop fields, action buttons, and footer
  buttons share a `36px` height; phone actions and footer buttons use `44px`. `Mark done`
  is primary while clean; `Save` becomes the sole primary button whenever there are unsaved
  edits or an error. In Inbox, Waiting, Someday, and Stale, when a save, an action, or a
  delete removes the Entry from the current list, the next Entry in the visible order
  (respecting sort and filters) opens immediately, replacing the current history entry so
  Back returns straight to the list. Focus moves to a screen-reader-only heading carrying
  the new Entry's Title so it is announced without opening the phone keyboard, while Undo
  remains available for the Entry that left. While details cover the page, the undo message
  takes the place of Type and Status in their header, beside Close, until it goes, with
  its own X before `Undo` so the two X buttons stay apart. No field or
  action moves, so repeating `Drop` on one Entry after another never lands on `Undo`. When
  details close, it moves back over the page for the rest
  of its time. It keeps the same position while the next Entry loads. Wherever it shows, its
  buttons are `44px` on phones, a long title is cut short but never the outcome after it (such
  as `to Someday`, on a second line on phones), and a failed undo turns into the soft
  `destructive` alert with its whole error and `Retry` in the same place, growing the header
  by a line if it wraps. After the last loaded Entry—or when the Entry
  stays in the list—details closes as usual. Today, All, Calendar, and Future Log always
  close details on save or delete.
- **Chips.** The `tint` utility: `secondary` in light. In dark, `selected` with normal text, so a chip does not
  outshine the primary button. A notice and the selected day on the phone calendar do the
  same, because dark `secondary` equals `primary` and the focus ring. On touch screens, a
  capture chip's remove button has a 44px hit area (`size-11`, `hover-only:size-6`) inside the
  pill so it never overlaps a neighbor.
- **Today's heading.** From 768px up the date ends the heading: `Today, Tuesday, December 29`,
  all in the heading's style. Phones have it below the heading, muted at 14px.
- **Checkboxes.** A 16px box with a 4px corner, the sheet color and a control border. Checked
  and partly checked boxes are filled with `primary` and have a `primary-foreground` mark.
  `index.css` draws them, so a checkbox needs no classes. High contrast mode keeps the
  browser's own.
- **Day and month strip.** Above quick capture on Today: today and the next three days, then
  the next five months, or three on phones. All cells are equally wide. Today is filled with
  `primary` and is not a link; the other days have the sheet color. The months have
  `surface-sheet-faint`, the sheet color at 45% over the page, so they recede. Cells have no
  border. The weekday (12px, 500) stands above the day number (14px, 700) in 48px cells. When
  the strip is at least 576px wide it stands beside the number, and cells are 38px with a mouse.
- **Future Log.** Each year is a heading with a muted entry count, above a grid of its
  months with 8px gaps. The year stays pinned on `background` while its months scroll,
  below the page header from 768px up and at the top on phones. The grid has four columns
  when the list is at least 768px wide, two when it is narrower. A month with entries
  spans the grid as a raised `surface-sheet` card (`rounded-xl`, `border`). Its name,
  count and `Add` stand on `muted` at 55%, in a 208px rail beside the shared rows, or in a
  44px bar above them when the list is narrow. An empty month is a 44px
  `surface-sheet-faint` cell (`rounded-md`, no border) with a muted name, like the strip's
  months; `Add` opens it into a full-width card to type in. When the list is narrower than
  344px, these cells show only the plus icon of `Add`. Counts are plain muted numbers,
  with a plus sign while more entries can be loaded. The current month's name is filled
  with `primary`. The month chosen in the strip has a `tint` box, because the last months
  cannot scroll to the top. Both boxes are `rounded-sm`. The years to jump to sit in a
  grouped `surface-sheet` pill, as in Calendar. Insets follow the tables and lists.
  Loading shows a card and four cells in outline (`role="status"`). With nothing to show,
  a short hint stands above the months, which stay usable.
- **Folders.** Today sorts entries into folders: Overdue, Fixed, Planned, Done today, in that
  order. Areas and the signed-out pages each have one, and the phone Calendar has small ones. A
  5px frame in the folder's color surrounds one sheet. On Today, an empty folder is not shown.
  The tab holds the name and the count, with a plus sign while more entries can be loaded. Each
  of Today's tabs stands one step further right, a third of the width on phones and a quarter
  from 768px up; on phones Planned and Done today share the last step. Done today loads apart
  from the others, so its loading line, its error and its "Load more done entries" button stay
  with it, below the rest.
- **Today rows.** A bullet, a one-line title and the detail that matters in that folder:
  lateness (`5d overdue` for 1–7 days, or the `Stale (59d)` pill beyond 7 days), time,
  urgent Deadline, or else Waiting, Note, or the Area and Tags. Lateness and urgent
  Deadlines share the same parts as every other list: assistive technology hears lateness
  in full words, and red with a warning triangle marks every urgent Deadline on both
  phones and desktop. Muted details are context, and phones leave them out. Rows are 38px
  high with a mouse and at least 44px on touch. An open entry has the `selected` fill and
  a bold title; a checked one has the fill alone. In Done today, titles are muted and
  struck through, and the detail is a muted Done.
- **Areas.** The add box shares quick capture's component and its button waits for a name. Below it,
  one `folder-planned` folder holds every Area, with the count in its tab. Rows are 44px high
  with a mouse and 52px on touch, and names wrap. Rename (`pencil`) and Delete (`trash`) are
  icon buttons, 36px with a mouse and 44px on touch. They always show, because managing Areas is
  what the page is for. Both are muted; Delete turns `destructive` only on hover or focus.
  Personal has a muted `lock` and Protected instead. Rename and `Confirm delete` open in the
  row, with their buttons on a line of their own on phones. Delete puts the focus on `Cancel`;
  `Escape` or `Cancel` returns it to the button that opened the row, and `Escape` closes only
  the row in use. The notice after a delete takes the focus, because its row is gone. A slow
  save never takes the focus from wherever the user has moved it. Loading shows the folder with
  grey bars (`role="status"`).
- **Signed-out pages.** Sign in, Create account and Sign up closed stand in the middle of the
  page under the wordmark, at most 400px wide. Each is one folder whose tab is the page
  heading and at least half the width. Sign in has the tab on the left in `folder-planned`,
  Create account on the right, and Sign up closed on the right in `folder-done`, with an
  outline `Back to sign in`. Fields and buttons are 44px on phones and 36px from 768px up.
  Loading shows the same folder with a blank tab and grey bars (`role="status"`). When the
  check for open sign-up fails, Create account says so, with an outline `Try again` in place
  of the form; it never claims that sign-up is closed.
- **Row controls.** On Today and in tables, with a mouse, a row's actions appear on hover, or
  when the keyboard reaches them. On Today its checkbox does too, and all checkboxes stay
  while anything is selected; in tables they always show. With a touch screen everything
  always shows, with 44px non-overlapping action buttons (`size-11`, `hover-only:size-8`)
  below the title when the row is narrow. On Today the
  hover actions cover the end of the title and stop before the row's detail. In wide tables,
  the hover actions cover the Area column only and stop before the columns after it
  (Deadline on Inbox; Date and Deadline on Waiting, Someday, Stale, and All). In narrow
  tables, hover actions appear at the right edge of the row. Future Log rows always show
  their actions and have no checkbox; when the list is narrower than 768px, their details go
  below the title. Active row actions (`Waiting`, `Someday`, `Drop`) use `tint` with a
  `primary/45` border on both desktop and phones, so they never look like the primary button.
  Areas always shows its actions. On phones, rows on Today, Inbox, Waiting, Someday, Stale,
  All, and Future Log have a 44px "more" button named after the Entry (Calendar has none).
  It opens a bottom sheet (`surface-sheet`, `rounded-t-2xl`, drag handle) with `Re-date`,
  `Waiting`, `Someday`, and `Drop` (and reopening an active Status). Each action saves, closes
  the sheet, and offers Undo; a failed action keeps the sheet open with a soft `destructive`
  alert. Closing the sheet returns focus to the button, or to an adjacent row (or the page
  heading) when the row leaves the list.
- **Bullets.** In every list and the Entry details header, the bullet says what an entry
  is: a dot for a Task, a ring for an Event, a dash for a Note, two bars for Waiting, a
  hollow diamond for Someday, a cross for Done, and a slashed circle for Dropped. Status
  wins over type. The bullet is a button that marks an entry Done, or reopens a closed
  entry (Done or Dropped). It is drawn at 20px, with a 44px touch area (36px with a
  mouse). Bullets are SVG shapes in the text color, never characters from a font.
  Navigation and action controls keep Lucide icons (`hourglass` for Waiting, `cloud` for
  Someday, `check` for Done, `ban` for Dropped).
- **Tables and lists.** Inbox, Waiting, Someday, Stale, and All place their rows inside a
  raised `surface-sheet` container (`rounded-xl`, `border`, inset `12px` on phones and
  `24px` from `768px` up). Below the `896px` (`@4xl`) container breakpoint (such as at
  `768px`), a table shows only the checkbox,
  bullet, and Title columns, with the shared single-line details bar under the Title; tags
  move into that details bar instead of wrapping beside the Title. In Inbox, Waiting,
  Someday, and Stale, a narrow table's header row places a Sort select beside select-all
  with `Default order` and ascending/descending options for that screen's columns. Phones
  have no sorting. From `896px` up, tables show only columns that say something after
  Title: `Area` and `Deadline` on Inbox; `Area`, `Date`, and `Deadline` on Waiting,
  Someday, and Stale; and `Status`, `Area`, `Date`, and `Deadline` on All. Sortable column
  headings always show a muted double-arrow cue without hovering and switch to a solid up
  or down arrow while active. All stays unsortable and states `Recently updated first.` in
  its subtitle. Outer containers never use `overflow-hidden`
  so focus rings and 44px bullet hit areas are not clipped; first and last rows carry the
  rounded corners instead. While at least one entry is selected on desktop, `BulkActions`
  floats at the bottom of the window over the list column (`surface-sheet`, `rounded-xl`,
  `border`, shadow, `sheet-enter`), with a divider before `Re-date` and exact `Done`,
  `Waiting`, `Someday`, `Dropped`, and `Re-date` labels, on one line; their icons show from
  a 600px bar. On Today it holds select-all; tables keep theirs in the header. With nothing
  selected, no bar shows and no space is reserved for it, including in loading skeletons.
  The undo message stacks above the bar, and the list and `scroll-padding-block` keep
  bottom clearance while the bar is open so the last rows and focused controls stay clear
  of it. Closed entries use `muted-foreground` and strikethrough rather than opacity. An
  open entry has the `selected` fill and a bold title; a checked one has the fill alone.
  Every phone list and Future Log share one single-line details bar in this order: lateness,
  Deadline, Date and Time, Status, Area, Tags. The end truncates first, and each screen
  omits what it already says (such as Status on Inbox, Waiting, Someday and Stale, or a
  month-precision Date under its own month in Future Log). It sits under the Title on phone
  lists and narrow Future Log, and at the right in at most 40% of the row on wide Future
  Log. Lateness reads `5d overdue` for 1–7 days and renders as a soft `folder-overdue` pill
  (`Stale (59d)`) beyond 7 days, with full words provided to assistive technology. Red and
  the warning triangle mark an urgent Deadline only; other Deadlines are plain muted text.
  Loading shows a sheet-shaped skeleton (`role="status"`). Empty states show a bold heading
  and a muted hint. Errors
  use an inline `Alert` (`role="alert"`) with a leading warning icon that names what
  could not load, never raw server text, with `Retry`. Today, Areas, and Calendar use
  the same one. After `Retry` the focus stays where the error was. Pagination errors
  stay below the loaded sheet so rows remain interactive.
- **Page intro.** Screens with a subtitle (`Inbox`, `Waiting`, `Someday`, `Stale`, `All`,
  `Areas`) share `PageIntro`: a concise sentence in `14px / 20px` muted text, inset `4px`
  inside phone boxes and flush from `768px` up.
- **Toolbar and filters.** Every filtered screen shares one `ViewToolbar` line with its
  own control on the left and its filters on the right:
  - `Today`, `Inbox`, `Waiting`, `Someday`: capture chips beneath the capture box.
  - `Stale`: its `PageIntro` subtitle.
  - `All`: Status segmented control beneath the search box (`All`, `Active`, `Done`,
    `Dropped`, using `tint` with a `primary/45` border and `aria-pressed`).
  - `Future Log`: year jump buttons, with `Show Done & Dropped` grouped among the filters.
  - `Calendar`: `Week | Month` segmented control, `< Today >` stepper, then the date range
    heading. The heading comes last because its width changes, so the controls stay put.
    View filter selects (`Area`, `Tag`, `Type`) are `40px` tall on phones and `32px` on
    desktop, and all equally wide (`160px` on desktop, sharing the line on phones) so a long
    name cannot stretch one. Whenever the left control and filters do not fit on one line,
    the filters collapse behind the `Filters` toggle (which counts active selections,
    including `Show Done & Dropped` on Future Log). Phones always collapse them so entries
    start higher. When filters match nothing, `"No entries match your filters."` shows a
    single `Clear filters` button (on `All` it clears search and Status too) and moves focus
    back to the toolbar after clearing; the duplicate toolbar button hides while the empty
    message is shown.
- **Calendar.** Week, Month, and the phone day list reuse `surface-sheet` cards (`rounded-xl`, `border`) with Today's `folder-fixed` and `folder-planned` colors and SVG BuJo bullets (`EntryBulletIcon`). Entry titles use weight 500 (`12px / 18px` in cells, cards, and chips). Fixed and Planned stay distinct without color through explicit `Fixed` and `Planned` headers/tabs and full borders (solid `folder-fixed` for Fixed, dashed `input` for Planned); in Month cells a dashed divider also separates them. Week uses CSS subgrid across all seven columns so the `Fixed` and `Planned` bands align horizontally regardless of day density, with the `Any day` rail on `card` beside the board (or above it when narrow). On tablet widths where the week scrolls sideways, subtle edge fades mark hidden days on each side that continues. Entry titles wrap in full; on the narrow board, words of ten letters or more hyphenate. `Any day` is always a section heading (`14px / 20px`, weight `800`). On the desktop header, the `Week | Month` toggle uses the shared segmented control (`aria-pressed`, `tint` with a `primary/45` border), and `< Today >` sits beside it in a grouped `surface-sheet` pill whose buttons have 44px hit areas on touch (`hover-only:size-7` for the arrows, `hover-only:min-h-7` for `Today`). Today is a filled `primary` circle (`aria-current="date"`), another selected day uses a `tint` circle, and days outside the month recede (`muted/50` in light, `card` in dark). Desktop Month day numbers are static text so the grid has no dead focus stops, while `Add`, entries, and `+N more` stay reachable by keyboard. Month caps cells at three entries and opens crowded days in a `surface-sheet` modal. The phone shows a compact Month card with indicator dots (`destructive` for active Deadlines, `primary` for entries), a short legend beneath the grid, and day labels that count entries and active Deadlines with proper plurals (for example, `1 entry, 1 deadline`), above mini `Fixed` and `Planned` folder sections (`folder-fixed` / `folder-planned` tab with count and frame) and `Any day`. Loading shows layout-matched `role="status"` skeletons, and load or drag-move errors use soft `destructive` `Alert` banners (`role="alert"`) with `Retry` or `Dismiss`.
- **Focus.** A 2px ring, 2px away from the control.
- **Icons.** Lucide lines. In navigation, a filled copy sits under the lines, so the fill
  never covers inner details. All and More have no fill. Today is `sun`, Inbox `inbox`,
  Calendar `calendar-days`, Future Log `telescope`, Waiting `hourglass`, Someday `cloud`,
  Stale `clock-alert`, All `list`, Areas `shapes`. A status uses the same icon as its view.
- **Navigation.** The current view has a lilac box, dark bold text and the active icon
  fill, in the sidebar, bottom bar and More sheet. From 768px up, a ghost icon toggle button
  left of the page heading (and `Ctrl/⌘+B`, disabled on phones or while another dialog, sheet,
  or drawer is open) switches the sidebar and announces whether it expands or collapses. From
  1280px up, it pushes the page between 208px and a 56px icon rail. Between 768px and 1279px,
  it opens the 208px sidebar over the page above a scrim while the page behind is inert;
  focus moves into the sidebar and returns to the toggle button on close. Choosing a view,
  Escape, clicking outside, the toggle button, or `Ctrl/⌘+B` closes it, and resizing across
  1280px restores the saved wide-window choice. Resizing to a phone width closes it so the
  page stays usable. In the rail, the house icon replaces the wordmark, thin
  dividers replace the `Review` and `Archive` headings, Inbox and Stale counts sit as small
  corner badges matching the phone bar, the email hides, Sign out becomes an icon button,
  and every icon keeps its accessible name and shows a tooltip on hover and keyboard focus.
  The Undo message and bulk actions bar follow the sidebar's real width rather than assuming
  208px. More is marked when the current view is inside it. Inbox and Stale show their counts
  in round badges. In dark, the Inbox badge swaps its colors on the lilac box, where it would
  vanish. On phones, the More
  button's accessible name includes its badge count (such as `More, 2 Stale`). A skip link
  (`Skip to main content`) is the first focus stop and moves focus to `<main>`. Each page
  sets its own browser tab title as `<Page> · Housekeeping`. Inbox, Waiting, Someday, Stale,
  and All show their loaded entry count beside the heading, with a plus sign while more
  entries can be loaded.
- **Copy and actions.** Every confirmation puts `Cancel` before the primary or destructive
  action, Areas included. `New entry` opens capture on both desktop and phones, `Add`
  submits every add box, and `Re-date` replaces `Set date` everywhere. Counts use correct
  plurals, and unfinished placeholders and pending labels use `…` instead of `...`.
- **Motion.** Color changes fade, the sidebar width and floating bar offsets ease over
  200ms, the narrow-desktop overlay sidebar slides in from the left over 200ms, sheets rise
  over 220ms, and the desktop details drawer slides in from the right over 220ms. With
  reduced motion on, nothing animates.

## Do's and Don'ts

- **Do** use the tokens above. Don't write a color value in a component.
- **Do** say in words or with an icon anything that color says.
- **Do** compare screenshots with Thai titles when changing type or row height.
- **Don't** add a decorative color. Lilac marks the current place and actions; red and the
  warning triangle mark urgent Deadlines, errors and destructive actions.
