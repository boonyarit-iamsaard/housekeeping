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
The protected default and fallback **Area** assigned to new entries on capture and used when another **Area** is deleted. It cannot be renamed or deleted.

**Tag**:
An optional, reusable, general-purpose label attached to zero or more entries (unique ignoring case and surrounding whitespace, created inline on the fly).
_Avoid_: Label, Keyword

### Statuses

**Status**:
The lifecycle state of an **Entry**: **Open**, **Waiting**, **Someday**, **Done**, or **Dropped**. Transitions between all five states are unrestricted and reversible.

**Open**:
The default active **Status** for an **Entry** that has not been deferred, completed, or let go.

**Waiting**:
An active **Status** for an **Entry** blocked on someone or something else, keeping it out of **Today** unless it is **Urgent**.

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
An optional date-only hard external cutoff where missing an **Entry** carries a real external cost.
_Avoid_: Due Date

**Urgent**:
A signal for an **Open** or **Waiting** **Entry** whose **Deadline** is within the next 7 days or has passed.

**Inbox**:
The collection of **Open** entries with no **Date**, awaiting triage.

**Today**:
The collection of entries needing attention on the current day in the owner's local calendar: **Open** **Task**s and **Event**s whose **Date** has arrived, **Open** **Note**s dated exactly that day, and **Urgent** entries. A month-precision **Date** arrives only once its month has ended.

**Days Overdue**:
The number of calendar days an **Open** **Task** or **Event** is past its **Date** (measured from the last day of the month for month-precision dates) in the owner's local calendar.

**Stale**:
A passive signal for an **Open** **Task** or **Event** with more than 7 **Days Overdue**, flagging it to re-date or mark **Dropped**.

### Workflows

**Future Log**:
The forward-looking view of entries planned for upcoming months and years, using month-precision or day-precision **Date**s.

**Weekly Reset**:
The recurring review rhythm for clearing **Inbox**, nudging **Waiting**, triaging **Stale**, and skimming **Someday**.
