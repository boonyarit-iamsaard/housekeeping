# Housekeeping

Personal task, event, and note tracking that combines Bullet Journal (BuJo) rapid capture and future-year planning with Getting Things Done (GTD) triage and review.

## Language

### Core concepts

**Entry**:
A single captured **Task**, **Event**, or **Note** with a required **Title**, optional **Body**, **Status**, **Area**, optional **Tag**s, and optional **Date** and **Deadline**.
_Avoid_: Item, Todo, Record

**Title**:
The short, required summary of an **Entry** — the only field needed during rapid capture.
_Avoid_: Name

**Body**:
Optional freeform details attached to an **Entry**, empty by default.
_Avoid_: Description, Notes

### Entry types

**Entry Type**:
The kind of an **Entry**: **Task**, **Event**, or **Note**. Defaults to **Task** on capture.

**Task**:
An **Entry** representing an action to do. Accrues **Days Overdue** and can become **Stale**.

**Event**:
An **Entry** representing something that happens on a **Date** (optionally at a **Time**). Accrues **Days Overdue** and can become **Stale** if left **Open** past its **Date**.

**Note**:
An **Entry** representing a fleeting idea or piece of information. Sits in **Inbox** when undated, appears on its **Date** when dated, and never accrues **Days Overdue** or becomes **Stale**.

### Categorization

**Area**:
A required single-select life domain on every **Entry** (seeded with **Personal** and `Work`, extensible with unique case-insensitive names). Deleting any non-protected **Area** reassigns its entries to **Personal**.
_Avoid_: Category, Folder, Workspace

**Personal**:
The protected default and fallback **Area**, assigned to a new **Entry** unless capture sets another (as a view filtered by **Area** does) and to entries whose **Area** is deleted. It cannot be renamed or deleted.

**Tag**:
An optional, reusable, general-purpose label attached to zero or more entries (unique ignoring case and surrounding whitespace, created inline on the fly).
_Avoid_: Label, Keyword

### Statuses

**Status**:
The lifecycle state of an **Entry**: **Open**, **Waiting**, **Someday**, **Done**, or **Dropped**. Transitions between all five states are unrestricted and reversible.

**Open**:
The default active **Status** for an **Entry** that has not been deferred, completed, or let go.

**Waiting**:
An active **Status** for an **Entry** blocked on someone or something else. It stays out of Today until its day-precision **Date** arrives or its **Deadline** becomes urgent, and never accrues **Days Overdue** or becomes **Stale**.

**Someday**:
A parked **Status** for an **Entry** you might act on later, distinct from an unprocessed **Inbox** entry.

**Done**:
A closed **Status** for an **Entry** that has been completed.

**Dropped**:
A closed **Status** for an **Entry** intentionally let go rather than deleted, preserving a record of what you chose not to do.

### Dates and signals

**Date**:
When you plan to look at an **Entry**, specified at either day precision or month precision; leaving it empty places an **Open** **Entry** in **Inbox**.
_Avoid_: Due Date, Scheduled Date

**Time**:
An optional local wall-clock time of day on a day-precision **Date**, used to anchor time-specific **Event**s and **Task**s without modeling durations or ranges.

**Deadline**:
An optional date-only hard external cutoff where missing an **Entry** carries a real external cost. Urgency surfaces for **Open** and **Waiting** entries within 7 calendar days (including past-due deadlines).
_Avoid_: Due Date

**Fixed**:
How an **Entry** sits on a day it cannot leave without a cost: an **Event** on its **Date**, an **Entry** with a **Time**, or any **Entry** on its **Deadline**. On Today, the Fixed folder also holds entries with an urgent **Deadline**, up to 7 days ahead, unless they are overdue.
_Avoid_: Scheduled, Hard landscape

**Planned**:
How an **Entry** sits on its day-precision **Date** when it is not **Fixed**: an intention that can move freely to another day or back to the month.
_Avoid_: Scheduled

**Inbox**:
The collection of **Open** entries with no **Date**, awaiting triage.

**Days Overdue**:
The number of calendar days an **Open** **Task** or **Event** is past its **Date** (measured from the last day of the month for month-precision dates) in the owner's local calendar.

**Stale**:
A passive signal for an **Open** **Task** or **Event** with more than 7 **Days Overdue**, flagging it to re-date or mark **Dropped**.

### Workflows

**Today Folder**:
One of the four groups that sort Today: Overdue, **Fixed**, **Planned**, and Done today. An **Open** or **Waiting** **Entry** sits in the first of Overdue, Fixed, and Planned that fits. Done today holds every **Entry** marked **Done** during the local day, whatever its **Date**, but not **Dropped** ones. It is computed, never stored, and is not an **Area**.
_Avoid_: Section, Category

**Future Log**:
The forward-looking view of entries planned for upcoming months and years, using month-precision or day-precision **Date**s.

**Calendar**:
The view of entries by day, over a week or a month, showing each on its **Date** and its **Deadline**, including past days and closed entries but never **Someday** ones. **Future Log** looks across months; **Calendar** looks within them.

**Weekly Reset**:
The recurring review rhythm for clearing **Inbox**, nudging **Waiting**, triaging **Stale**, skimming **Someday**, and looking back over last week and ahead to the coming weeks in **Calendar**.
