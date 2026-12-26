# Which BuJo and GTD concepts to adopt, and where a week calendar fits

Researched 2026-12-26 against the Bullet Journal and David Allen Company sites. Text marked **Inference** is ours. The books themselves were not available; see [Sources and limits](#sources-and-limits).

## Recommendation

Build prototype A and give its Calendar a **Month/Week switch**, opening on Week on desktop. Keep Future Log as a separate view.

1. **Week shows two groups in each day.** _Fixed_ holds Events, Tasks with a Time, and Deadlines. _Planned_ holds everything else with that Date.
2. **A "This month" list sits beside the week.** It holds the current month's month-precision entries. Drag one onto a day to give it a day Date, or back to make it "any day this month" again.
3. **Dragging changes only the Date, never the Deadline.** Keyboard and touch users get the same result from the existing quick-date control.
4. **Weekly Reset gains two glances at Calendar:** last week, then the weeks ahead. It stays passive.
5. **Phone keeps A's month grid with the day's list below it.** No week board and no dragging.

None of this needs a schema change. It does need a new date-range query in the API (see [Cost](#cost)).

## Main findings

- **A weekly log is optional in BuJo.** The site names Index, Future Log, Monthly Log and Daily Log as the core modules, and says they are ["the only ones you need to get started"](https://bulletjournal.com/blogs/faq/what-are-modules-in-the-bullet-journal-method). Another official page does [describe a Weekly Log](https://bulletjournal.com/blogs/faq/what-is-the-bullet-journal-method) among the logs you can expect to use.
- **BuJo supports placing tasks on days.** The same page says you can ["migrate tasks to specific days in your daily log"](https://bulletjournal.com/blogs/faq/what-is-the-bullet-journal-method) from the monthly log.
- **GTD warns against it.** David Allen: ["Only put items that cannot be done any other day on your calendar"](https://gettingthingsdone.com/2021/10/why-list-is-a-dirty-word-2/).
- **Housekeeping can hold both views, if the screen shows the difference.** Date means "when you plan to look at it", which is softer than a GTD calendar entry. A week board that draws all dated entries alike would hide that.
- **GTD's Weekly Review looks at the calendar in both directions.** The [official checklist](https://gettingthingsdone.com/wp-content/uploads/2014/10/Weekly_Review_Checklist.pdf) includes the past and upcoming calendar. Weekly Reset includes neither today.
- **Housekeeping has no obvious home for "clarified, but any day".** An Open entry with no Date is in Inbox by definition. **Inference:** this pushes the owner to invent day Dates. The month-precision Date already solves it, but it is only visible in Future Log.

## What BuJo says

**Rapid logging.** Entries are short and bulleted as [tasks, events or notes](https://bulletjournal.com/blogs/faq/what-is-rapid-logging-understand-rapid-logging-bullets-and-signifiers). A task can also be complete (`X`), migrated (`>`) or scheduled (`<`). Signifiers such as priority (`*`) are optional extras. Events may be planned or logged after they happen. Notes are things to remember that are not necessarily actionable. A later post by the site uses [notes, actions, moods and events](https://bulletjournal.com/blogs/bulletjournalist/how-to-improve-focus-using-a-bullet-journal), so the set is not fixed.

**Logs.**

- The [Daily Log](https://bulletjournal.com/blogs/faq/how-to-write-a-daily-log) records the day as it happens. The page also suggests writing down at the start of the day what needs doing.
- The [Monthly Log](https://bulletjournal.com/blogs/faq/monthly-log) pairs a calendar page with a task page. The task page lists what you want to tend to that month, without assigning days.
- The [Future Log](https://bulletjournal.com/blogs/faq/how-to-make-a-future-log) holds items scheduled months ahead, or things "you want to get around to someday".
- A Weekly Log is something ["some Bullet Journalists also create"](https://bulletjournal.com/blogs/faq/monthly-log), in the page credited to Ryder Carroll. Where the site describes one, [timed events go on one page and a task list for the week on the other](https://bulletjournal.com/blogs/faq/what-is-the-bullet-journal-method). It is not a grid of tasks per day.

**Migration.** At [the end of each month](https://bulletjournal.com/pages/migration), review unfinished tasks, strike out those no longer worth the effort, and move the rest forward. Then pull in Future Log items that have become current. _Migrating_ moves a task [forward into the next Monthly Log or a Collection; _scheduling_ moves it back into the Future Log](https://bulletjournal.com/pages/how-to-bullet-journal). Rewriting is slow on purpose: it ["makes you pause and consider each item"](https://bulletjournal.com/pages/migration). Outside the monthly review, unfinished tasks can move [to a later day or the next week](https://bulletjournal.com/blogs/faq/what-is-the-bullet-journal-method).

**Reflection.** Carroll suggests [a morning and an evening review](https://bulletjournal.com/blogs/bulletjournalist/reflection). The site's ritual guide adds a [weekly ritual](https://bulletjournal.com/pages/a-ritual-checklist-to-help-you-bujo-consistently): tidy records and set intentions for the week ahead. So the weekly _ritual_ has a clearer place than the weekly _spread_.

**Collections** group [related tasks, notes and events](https://bulletjournal.com/blogs/faq/collections) by theme or project.

## What GTD says

**Five steps.** [Capture, clarify, organize, reflect, engage](https://gettingthingsdone.com/what-is-gtd/). Clarifying means deciding whether something is actionable and what the next action is. Anything that takes [under two minutes](https://gettingthingsdone.com/2020/05/the-two-minute-rule-2/) is done at once.

**Calendar.** ["There are only three things that belong on your calendar"](https://store.gettingthingsdone.com/wp-content/uploads/2023/12/GTD_Todoist_SAMPLE_LTR.pdf): time-specific actions, day-specific actions and day-specific information. This is the day's "hard landscape". Work due _by_ a day, or possible on _any_ day, belongs on a Next Actions list. Two official statements soften the rule:

- Time blocked for project work [counts as time-specific](https://store.gettingthingsdone.com/wp-content/uploads/2023/12/GTD_Todoist_SAMPLE_LTR.pdf). Allen also advises [booking time for actions over an hour](https://gettingthingsdone.com/2010/09/davids-coaching-advice-on-tracking-actions-with-due-dates/) that must be done within about a week.
- A deadline can put an [early warning on the calendar](https://gettingthingsdone.com/2010/07/missing-deadlines/), as day-specific information.

**Daily to-do lists.** Allen says they usually leave [undone items, guilt and the work of moving them to the next day](https://gettingthingsdone.com/2021/10/why-list-is-a-dirty-word-2/). A company staff member [advises against them](https://forum.gettingthingsdone.com/threads/need-help-related-to-daily-todo-list.17475/) unless you are experienced, because moving tasks from day to day erodes trust in the system. The company gives a similar warning about [putting due dates on nearly everything](https://gettingthingsdone.com/wp-content/uploads/2022/04/GTD_GoogleApps-Desktop_SAMPLE_A4.pdf).

**Lists.**

- A [next action](https://gettingthingsdone.com/2010/10/some-key-gtd-definitions/) is the next physical, visible step. A project is any outcome needing more than one step.
- Sorting by [context](https://store.gettingthingsdone.com/wp-content/uploads/2023/12/GTD_Todoist_SAMPLE_LTR.pdf) (place, person or tool) is recommended, though a [single Next Actions list](https://gettingthingsdone.com/wp-content/uploads/2018/08/GTD_Outlook_2013-2016_sample.pdf) can be enough.
- [Waiting For](https://gettingthingsdone.com/wp-content/uploads/2018/08/GTD_Outlook_2013-2016_sample.pdf) items should carry the date you started waiting and be reviewed at least weekly.
- [Someday/Maybe](https://gettingthingsdone.com/2010/10/some-key-gtd-definitions/) carries no commitment except to review it.
- A [tickler file](https://gettingthingsdone.com/2010/05/tickler-lite/) brings an item back on a chosen date. Allen's "lite" version uses weekly and monthly folders. The company separates [deciding later whether to act from a reminder of something actionable](https://gettingthingsdone.com/2026/10/how-to-use-a-tickler-or-bring-forward-filing-system/).

**Weekly Review.** The [checklist](https://gettingthingsdone.com/wp-content/uploads/2014/10/Weekly_Review_Checklist.pdf) has [eleven steps](https://gettingthingsdone.com/2011/11/gtd-best-practices-review-part-4-of-5/):

- _Get clear:_ collect loose papers, empty the in-tray, empty your head.
- _Get current:_ review action lists, past calendar, upcoming calendar, Waiting For, projects and checklists.
- _Get creative:_ review Someday/Maybe, then add new ideas.

The past calendar is checked for leftover actions, the upcoming one for actions it triggers. Separately, Allen looks each evening at the [next few days, "maybe the week"](https://gettingthingsdone.com/2020/05/the-night-before/), and notes that a day, a week and a month [prompt different thoughts](https://gettingthingsdone.com/2017/05/episode-30-david-allen-gtd-keynote-in-milan-part-two/).

## Where they agree and conflict

They agree on fast capture, regular review, dropping what no longer matters, and keeping distant ideas out of the day. Bullet Journal's site has published a practitioner certified in both who finds they [work together](https://bulletjournal.com/blogs/bulletjournalist/getting-things-done-with-bujo).

They conflict on **dragging undated tasks onto days**. This table is our reading of the sources above:

|                        | BuJo                             | GTD                                        |
| ---------------------- | -------------------------------- | ------------------------------------------ |
| Task on a day          | A normal choice, revised by hand | Only if it must happen that day            |
| Unfinished at day end  | Migrate it or strike it out      | A sign it should not have been on that day |
| Home for flexible work | The month's task page            | Next Actions, by context                   |
| Cost of moving a task  | Deliberately high                | Repeated moving erodes trust in the system |

**Inference: what Date and Deadline change.**

- GTD's rule protects one thing: a glance at the day must show what is truly fixed. In Housekeeping that is an Event, a Time or a Deadline. A plain Date is closer to a tickler or a Daily Log plan, so placing a Task on Thursday does not break the rule as long as it looks different from a dentist appointment.
- An untimed Task that can only happen on Thursday looks flexible in this scheme. Setting its Deadline to Thursday moves it to Fixed, if missing it has a real cost. Accept that gap rather than add a field.
- Dragging removes the friction BuJo relies on. Days Overdue and Stale partly replace it by making slippage visible. Do not add "move all unfinished to today".
- Dragging straight from Inbox skips clarifying. "This month" is the better source; Inbox entries can be dated from Inbox.

## How A should take in the week

| Option                              | For                                                                      | Against                                                                                                    |
| ----------------------------------- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| **Calendar with Month/Week switch** | One place for time; small addition to A; serves both planning and review | Week is one click away from Today                                                                          |
| Week board as Today on desktop      | Always visible                                                           | Today also shows overdue entries and near Deadlines; seven columns dilute it and invite a daily to-do list |
| Week board as the Weekly Reset      | Matches BuJo's weekly ritual                                             | Weekly Reset is mostly undated lists, and #34 kept it free of a dedicated screen                           |
| B's planner replaces Future Log     | Direct dragging across a year                                            | Loses the readable month list, which is BuJo's core module for the year                                    |

**Pick the first.**

**Future Log stays.** It answers "what is coming this year?", while Calendar answers "what does this week or month look like?". Month-precision entries appear in both, as in A today.

**Two details in B's prototype should not carry over.** Dropping an entry on a day always sets its Status to Open, so a Waiting entry silently stops waiting. Its queue also mixes Inbox, Waiting, Stale and Someday into planning; those belong in their own views.

**Phone.** `PRODUCT.md` puts planning on desktop, and capture and checking on phone. A's month grid and day list already cover checking. Use the same Fixed and Planned groups in the day list.

**What would change this choice:**

- If Month goes unused after a few weeks, make Calendar week-only.
- If you open Week every morning before Today, reconsider Week as the desktop home.
- If most Planned entries slip each week, stop dragging to days and work from "This month".
- If you often plan on the phone, add a week strip there.

### Cost

No schema change. The existing `future-log` API view starts at the current month and selects by Date only. Calendar also needs past weeks, and entries that have a Deadline in range but no Date. That means a date-range query over both existing fields, with closed entries available for looking back.

## Concept table

"None" means no schema change.

| Concept                   | Housekeeping today                                     | Decision  | Reason                                                      | Needs                                |
| ------------------------- | ------------------------------------------------------ | --------- | ----------------------------------------------------------- | ------------------------------------ |
| Rapid logging / capture   | Covered: Title-only capture                            | Keep      | Already the core of the app                                 | None                                 |
| Task, Event, Note bullets | Covered: Entry Type                                    | Keep      | Same three types                                            | None                                 |
| Signifiers, priority      | Partly: Tags                                           | Skip      | Deadline and Tags are enough                                | None                                 |
| Daily Log                 | Partly: Today, plus `closed_at` history                | Keep      | Today is a working list, not a journal                      | None                                 |
| Monthly Log               | Partly: month-precision Dates, seen only in Future Log | **Adopt** | Gives "any day this month" a visible home                   | None; "This month" list in Calendar  |
| Weekly log                | Missing                                                | **Adapt** | Optional in BuJo; useful as a view, not as new data         | None; date-range query               |
| Future Log                | Covered                                                | Keep      | Core BuJo module                                            | None                                 |
| Migration                 | Partly: re-date, Dropped, Days Overdue, Stale          | Keep      | Month-level entries already resurface when their month ends | None; no bulk rollover               |
| Reflection                | Partly: Weekly Reset                                   | Skip      | Prompts and rituals would break the passive principle       | None                                 |
| Collections, Index        | Partly: Areas, Tags, search                            | Skip      | Project pages are deferred to v2                            | None                                 |
| Clarify                   | Partly: Inbox triage by hand                           | Keep      | A forced step would slow triage                             | None                                 |
| Two-minute rule           | Covered: one-tap Done                                  | Skip      | A habit, not a feature                                      | None                                 |
| Hard landscape            | Partly: Event, Time and Deadline exist, not separated  | **Adopt** | Keeps a week board honest                                   | None; Fixed and Planned groups       |
| Next actions              | Partly: an undated Open entry counts as Inbox          | **Adapt** | "This month" serves as the short list                       | None                                 |
| Contexts                  | Partly: Tags, such as `errands`                        | Skip      | Tag filtering is enough for one person                      | None                                 |
| Projects                  | Missing                                                | Skip      | Ruled out of v1 in #37                                      | Schema change if ever wanted         |
| Waiting For               | Partly: Waiting status, no "waiting since" date        | Keep      | Write the date in the Body for now                          | Schema change to track it reliably   |
| Someday/Maybe             | Covered: Someday                                       | Keep      | Same meaning                                                | None                                 |
| Tickler file              | Covered: Date, at day or month precision               | Keep      | "When you plan to look at it" is a tickler                  | None                                 |
| Weekly Review             | Partly: lists only, no calendar                        | **Adapt** | Add last week and the weeks ahead                           | None; update the `GLOSSARY.md` entry |

## Resolved questions

The [Calendar and app shell spec](https://github.com/boonyarit-iamsaard/housekeeping/issues/69) settled the questions this research left open.

1. **Should Week be the default on desktop?** Yes. Month overlaps more with Future Log.
2. **Should a Waiting entry reach Today on its Date?** Yes, when the Date has day precision. It stays in Today until changed, and never counts as overdue or Stale. A month-precision Date does not bring it into Today. `GLOSSARY.md` defines this under Waiting.
3. **What happens when a Someday entry is given a Date?** It stays out of Calendar, so it can never be dragged there.

## Sources and limits

- **Books:** no usable text of _Getting Things Done_ or _The Bullet Journal Method_ was found on the publisher pages tried. Claims here rest on the authors' own sites and may be less detailed than the books.
- **Unverified:** the well-known GTD phrase calling the calendar "sacred territory", and any allowance in the book for a loose daily list. Both turned up only in forum posts quoting the book, so neither is relied on.
- **Setup guides:** the David Allen Company PDFs are public samples, not complete guides.
- **BuJo pages:** several are credited to "Bullet Journal" or guest authors, not Carroll. They also disagree about how central the Weekly Log is; this note follows the page that lists the core modules.
- **Forum:** the daily-list advice is a reply by a David Allen Company staff member, not an article by Allen.
