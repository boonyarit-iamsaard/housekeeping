# Lilac hint: the approved redesign direction

Approved by the owner on 2026-12-28. These pictures of Today are the visual reference for the redesign. The app has its colors, fonts, icons, navigation, and Today's folders and bullets; the strip and Done today are still to come.

[apps/web/DESIGN.md](../../../apps/web/DESIGN.md) is the authority on the look, including values that changed after these pictures. This folder is the history behind it.

| Screen  | Light                                      | Dark                                     |
| ------- | ------------------------------------------ | ---------------------------------------- |
| Desktop | ![Desktop, light](today-desktop-light.png) | ![Desktop, dark](today-desktop-dark.png) |
| Phone   | ![Phone, light](today-phone-light.png)     | ![Phone, dark](today-phone-dark.png)     |

## What was approved

- **Layout:** a tickler file. Each group on Today is a folder with a stepped tab, a count and one sheet of entries. A strip of days and months sits above it.
- **BuJo bullets:** a dot for a Task, a ring for an Event, a dash for a Note, two bars for Waiting and a cross for Done. The bullet is also the control that marks an entry Done.
- **Font:** Nunito.
- **Icons:** Lucide, already installed, with a soft lilac fill under the lines. Today is `sun`, Calendar `calendar-days`, Future Log `telescope`, Someday `cloud`, Stale `clock-alert` and Areas `shapes`. Inbox, Waiting and All keep their current icons. All and More have no fill.
- **Corners:** 11px on controls and navigation, 18px on the phone's add button.

## Colours

Values used in the pictures:

| Role                      | Light     | Dark      |
| ------------------------- | --------- | --------- |
| Page                      | `#f6f4fa` | `#272238` |
| Navigation                | `#fcfcfe` | `#211d30` |
| Detail panel              | `#fcfcfe` | `#312b46` |
| Sheet                     | `#ffffff` | `#342e49` |
| Text                      | `#29233a` | `#f3f2f0` |
| Muted text                | `#625e70` | `#c2c0c4` |
| Primary button            | `#5b4a86` | `#e5dcf7` |
| Text on primary           | `#ffffff` | `#29233a` |
| Active navigation         | `#e5dcf7` | `#e5dcf7` |
| Text on active navigation | `#29233a` | `#29233a` |
| Selected entry            | `#f3effb` | `#4a435f` |
| Field border              | `#a99fc0` | `#7d7985` |
| Line between entries      | `#edebf2` | `#47425a` |
| Icon fill                 | `#cfbdf2` | `#5d5080` |
| Icon fill, active         | `#cfbdf2` | `#c3aeee` |
| Overdue folder            | `#f9d3d8` | `#9e6169` |
| Fixed folder              | `#f8e9c2` | `#7e714e` |
| Planned folder            | `#ddd2f4` | `#7a67a2` |
| Done today folder         | `#e4e1ea` | `#4c4757` |

## Still open

- **Every screen except Today.** The others inherit this look, but their layouts have not been drawn.
- **Done today.** The Today query leaves out closed entries, so this folder needs a server change.
