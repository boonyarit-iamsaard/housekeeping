# Product

<!-- impeccable:product-schema 1 -->

> Facts below come from the repository (`GLOSSARY.md`, ADR 0002, issues #24, #34,
> #37) unless marked **open** or **confirmed**. The owner chose to settle the open
> decisions by looking at a prototype.

## Platform

web

## Users

**Confirmed:** the owner, who is also the maintainer, and their household. Each
person has their own account and their own entries. Phone and desktop matter equally:

- **Phone:** capture a thought in under two seconds, check Today, tick things off.
- **Desktop:** plan the morning, work from Today all day, search history, and walk the
  Weekly Reset.

## Product Purpose

Housekeeping tracks personal tasks, events, and notes. It replaces a Notion
workspace where phone capture was slow, month-level planning had no native
support, and overdue signals needed brittle formulas. It succeeds when capture is
instant, Today is trustworthy, and the Weekly Reset takes little effort.

## Positioning

Bullet Journal capture and Future Log planning combined with Getting Things Done
triage. A Date can be a day or only a month, and a Deadline is separate from the
Date you plan to look at something.

## Operating Context

- Daily loop: capture, Today, Inbox.
- Weekly Reset: walk Inbox, Waiting, Stale, and Someday. It is a passive rhythm.
- Planning: Future Log, covering the current month, the next 12, and later months
  that hold entries.
- **Confirmed:** entries are written in English and Thai.

## Capabilities and Constraints

- Views today: Today, Inbox, Calendar, Future Log, Waiting, Someday, Stale, All, Areas.
- Every Entry row offers done in one step. On desktop, re-date, Waiting, Someday, and Drop
  are one step too; on phones, they sit inside the row's action sheet.
- Terminology follows the root `GLOSSARY.md`, including its _Avoid_ lists.
- React, TanStack Router and Query, Tailwind 4, and Base UI, against a separate
  API origin.
- **Confirmed:** the redesign replaces the look and keeps the user journey: the views
  and what each one does.
- **Open:** whether household members will ever share entries. Nothing is shared today.
- **Confirmed:** Calendar sits beside Future Log, with Month and Week. Desktop opens on
  Week; the phone shows the month and a day list.
- **Confirmed:** desktop adds a sortable table (folders on Today), a right-hand detail
  drawer, and bulk status and Date changes. Keyboard triage stays out.
- **Confirmed:** the phone version is installable, without offline use or notifications.

## Brand Commitments

- Name: Housekeeping.
- **Confirmed:** neat, clean, and cozy, in the approved
  [Lilac hint direction](../../docs/design/lilac-hint/README.md), recorded in
  [DESIGN.md](DESIGN.md). The phone layout should feel like a mobile
  app; the desktop layout should feel like a full-feature admin panel.

## Evidence on Hand

`pnpm db:seed` creates sample entries for a demo account. There are no
testimonials or usage metrics; do not invent any.

## Product Principles

1. Capture needs only a Title.
2. Signal passively. No nagging, reset timers, or forced checklists.
3. Letting go is a recorded choice: Dropped comes before delete.
4. Status changes are reversible and never discard a Date.
5. Phone and desktop serve different moments, so their layouts may differ.
