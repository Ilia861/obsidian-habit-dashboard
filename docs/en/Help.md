# Help — Habit Dashboard {{version}}

## Change language

**Русский интерфейс:** в свойствах своей заметки дашборда установите `language: ru`.

[Open the dashboard from the install package]({{dashboardName}}). If you kept a different filename, open your own dashboard note.

You can rename files within your configured habits folder, including using Russian names such as `Чтение.md`. **`habit_name`** sets the card label, for example `habit_name: Чтение`. Keep the same **`habit_id`** to retain the habit's identifier. Card names and units appear as entered in the note. The `unit` field sets a numeric habit’s unit label.

## Add a habit

1. Check `habits_folder` in your dashboard properties. Create a Markdown file in that folder, relative to your dashboard note. The install package defaults to `{{folder}}/{{habitsFolder}}/`. If your dashboard uses `Привычки`, create the file there.
2. Copy a template and set a unique `habit_id`, a name and a start date. Replace the sample journal rows with your own entries or start with an empty journal.
3. Set an integer `order` and optionally add one `category`. Save the note and wait for Dataview to index it.

### Daily calendar

```markdown
---
habit_id: swimming
habit_name: Swimming
habit_type: boolean
category: Health
start_date: 2026-11-01
order: 5
---

## Journal

- [date:: 2026-11-01] [value:: true]
- [date:: 2026-11-02] [value:: false]
```

### Numeric habit

```markdown
---
habit_id: books
habit_name: Reading books
habit_type: number
category: Learning
unit: pages
start_date: 2026-11-01
order: 10
---

## Journal

- [date:: 2026-11-01] [value:: 15]
- [date:: 2026-11-02] [value:: 2.5]
- [date:: 2026-11-03] [value:: 0]
```

### Event calendar

```markdown
---
habit_id: meetups
habit_name: Meetups
habit_type: boolean
category: Leisure
schedule: event
count_no_event: false
start_date: 2026-11-01
order: 15
---

## Journal

- [date:: 2026-11-01] [value:: true]
- [date:: 2026-11-02] [value:: false]
```

Use this calendar to track days with meetings, outings or other events. **Event happened** counts the date once. **No event** records an explicit `false`. A blank day has no entry. Tracking starts on `start_date`, and the first entry may be later.

The card shows Start, Event days in month, Year and Total. This week appears in the current month. It follows the dashboard's Week Start setting (`week_start`) and can include dates in the previous month.

### Calendar with a period goal

This example tracks three days of stretching in a Monday–Sunday week.

```markdown
---
habit_id: stretching
habit_name: Stretching
habit_type: boolean
category: Health
start_date: 2026-11-02
order: 20
schedule: period
period_unit: week
period_length: 1
period_anchor:
target: 3
hide_progress_bar: false
---

## Journal

- [date:: 2026-11-02] [value:: true]
- [date:: 2026-11-03] [value:: false]
- [date:: 2026-11-04] [value:: true]
```

### Numeric goal per period

This example sets a goal of walking 12.5 km per week.

```markdown
---
habit_id: walking_distance
habit_name: Walking distance
habit_type: number
category: Health
unit: km
start_date: 2026-11-02
order: 25
schedule: period
period_unit: week
period_length: 1
period_anchor:
target: 12.5
hide_progress_bar: false
---

## Journal

- [date:: 2026-11-02] [value:: 5]
- [date:: 2026-11-02] [value:: 2.5]
- [date:: 2026-11-04] [value:: 6]
```

### Habit properties and journal format

Use one date/value pair per list item, all on one line. Actual records must not be inside a code block. Stored dates always use `YYYY-MM-DD`; stored numbers use a decimal point. Boolean values are unquoted lowercase `true` or `false`. Numeric values must be finite and nonnegative.

| Property | Required | Meaning |
|---|---|---|
| `habit_id` | Yes | Unique nonempty text identifier |
| `habit_name` | Yes | Display name; changing it does not change history |
| `habit_type` | Yes | `boolean` or `number` |
| `start_date` | Yes | First tracked date, e.g. `2026-11-01` |
| `order` | Yes | Integer; smaller values appear first |
| `unit` | For number | Nonempty measurement unit, e.g. `pages` |
| `category` | No | One text category for filtering and grouping, e.g. `Health` |
| `schedule` | No | `daily` by default, `period` for a period goal, `event` for a boolean event calendar |

Only direct children of the configured habits folder are scanned. Boolean calendars appear first, numeric charts second. Each group sorts by order, then name, then file path. The habit title opens its source note. Rename files within Obsidian to retain normal link handling. Before deleting a habit, back up its file; delete it or move it outside the configured habits folder to remove its card.

## Language, dates and storage

Edit these dashboard properties (keep your existing properties in the same YAML block):

```yaml
language: en
date_format: "YYYY-MM-DD"
habits_folder: "{{habitsFolder}}"
cssclasses:
  - habit-dashboard-page
```

`language: ru` or `language: en` changes the interface, messages and Help link. It does not translate your habit names or units, rename files, or change their content. **Keep `habits_folder` and `date_format` when switching language.** The folder is relative to the dashboard note and is independent of language. Paths use `/`; a leading slash, backslashes, empty segments and `.` / `..` are rejected. If omitted, the unified package uses `Habits` regardless of interface language. When updating an older Russian installation, explicitly keep `habits_folder: "Привычки"`.

When `date_format` is omitted, English displays dates as `YYYY-MM-DD` and Russian as `DD.MM.YYYY`. A specified format takes priority. Supported examples: `DD:MM:YYYY`, `DD.MM.YYYY`, `DD/MM/YYYY`, `YYYY-MM-DD`, or another order using each uppercase token exactly once and the same separator from `: . / -`. Invalid settings show a warning and fall back to ISO display. Stored dates never change. Number labels follow the interface language, while stored numbers always use a point.

Both `## Journal` and `## Журнал` are recognized regardless of interface language. Existing headings remain unchanged; a newly created journal uses the current language. Multiple journal sections are ambiguous and must be corrected manually. The package includes exactly two Help files: `Help.en.md` and `Help.ru.md`. The dashboard opens the file matching its interface language.

## Mark a calendar day

Click a date and choose **Done** or **Not done**. The event calendar uses **Event happened** and **No event**. You can edit days from the start date through today. Use **Cancel** or Escape to close the dialog without saving. **Open habit file** opens the source note in a new tab.

Editing an existing entry changes its `true` or `false` value. Marking a new date adds a journal row and preserves existing comments and formatting. The cell updates as soon as the write is confirmed. Editing the same habit is disabled while the save is in progress.

Duplicate boolean dates remain visible, with expanded diagnostics showing line numbers. Display and statistics use **OR**: any `true` marks the day as done, and a date counts once. Only editing the duplicated date is blocked until you keep one record manually; other dates remain editable. No automatic deduplication occurs.

## Add a numeric record

Use **Add record** in the numeric card; clicking or tapping the chart performs no action. The date defaults to today even when viewing an older month. Quantity starts blank and shows the habit's unit. Zero and nonnegative fractions with a point or comma are accepted, e.g. `5`, `0`, `2.5` or `2,5`. Future and pre-start dates are not accepted. The date picker may follow your system format; the formatted date is also shown below it.

The preview shows the existing day total and the proposed addition. **Add** (or Enter in the quantity field) always appends a new row; Cancel/Escape does not write. Three additions of 5, 5 and 20 create three records and a daily total of 30. This is true in every chart mode: the input is a contribution, never a replacement total or average. Correct mistaken entries manually in the source file.

Graphs and statistics update after the write succeeds. The chosen month and chart mode stay selected. If the entry belongs to another month, switch to that month. If saving fails, check the source note before entering the value again.

## Numeric statistics

A day counts as done when its daily sum is greater than zero. Three contributions on one day add up to one completed day. In a past month, a recorded zero and a missing day from the habit's start count as days not done.

The current month shows the current streak, current misses and longest streak in days. Past months show only the longest streak as of the last day of the selected month. That streak can begin in an earlier month. Counts and sums appear in month-then-total order. In history, Total done and All-time total include records from the start date through the end of the selected month. Sum labels use the exact `unit` value from the habit note, for example `pages`.

For numeric goals per period, streaks and misses are counted in periods. The totals below the chart count completed days and quantities. The progress section appears in the current month when it is enabled in the habit properties.

## Read the dashboard

- **Previous** stops at the earliest valid start month. **Next** stops at the current month. An empty set, invalid habits or future-only start dates leave the current month selected. Boundaries update after Dataview indexes added or removed habits.
- In a daily calendar, ✓ means done and × means missed. Today has a dotted border while pending. In a period calendar, ✓ and × are explicit marks and a blank day has no entry. In an event calendar, ● means Event happened and − means No event. A blank day has no entry. Today is outlined. Hover over a date to see its date and status.
- For daily habits, a day is done when it has a `true` entry or a positive daily sum. A past day without an entry is missed. A blank today preserves the streak through yesterday. An explicit `false` or zero breaks it immediately. Current misses count elapsed days, and a success today resets them.
- Calendar and numeric totals end today in the current month or on the last day of the selected past month.
- Daily mode shows daily totals. A recorded zero is a point at zero; no observation is a gap.
- Cumulative mode starts from zero each selected month; missing observations remain gaps, later points include earlier contributions.
- The 7-day average uses the selected day plus six preceding calendar days, including the previous month. Missing days and pre-start days contribute zero; the divisor is always 7. Missing observations remain gaps; explicit zero remains an observation with its transformed average.

Labels round to two decimal places; calculations use JavaScript number precision. Graph height stays 190 px, scale text 11 px. Calendars use 3 columns from 628 px of content width, 2 from 408 px, and 1 below that. Sidebar widths and zoom matter more than screen resolution. The note-specific CSS class provides 32 px side margins without changing other notes.

## Troubleshooting

| Problem | Check |
|---|---|
| No card | Check the selected category, the `habits_folder` property, required fields and diagnostics |
| Missing data | One date/value pair per list line, ISO date, correct value type |
| Blank chart | Habit type, selected month, start date, diagnostics |
| Wrong layout | Enable the `habit-dashboard` CSS snippet |
| Evaluation error | Enable Dataview JavaScript Queries; use Reading view or Live Preview |
| Changes not visible | Wait for indexing, reopen the note; restart Obsidian if necessary |
| Duplicate date warning | Open the linked file and keep one boolean record per date manually |
| Conflicting habit_id | Give each file a unique ID; histories are never merged |
| Startup indexing message | Wait and reopen; the dashboard will not guess another active note's path |

The entry dialog shows errors it detects before saving. If the save fails after the dialog closes, the card keeps its last confirmed state and there may be no separate message. Open the source note and check for the entry before trying again. For example, concurrent edits or moving the note can stop a save.

Back up your Obsidian Vault before updating. Replace the dashboard code, both Help files and the CSS. Keep your dashboard properties and personal habit notes.

## Calendar statistics and first weekday

Set `week_start: monday` or `week_start: sunday` in the dashboard properties. Monday is the default. The setting controls the first column in all calendars and the start of the event week. The boundaries of a weekly goal follow its own anchor, so changing the column order preserves recorded goal results.

All calendars show Start, a count for the selected month, Year and Total. Year starts on January 1 of the selected year. Total starts on the habit's start date. Both end today in the current month or on the last day of the selected past month.

Daily calendars count days without a record after they pass, and days explicitly marked Not done up to today. Dates before the start are excluded. Historical daily and period cards show the longest streak as of the selected cutoff, including any streak that began in an earlier month. Current streaks and current misses appear only when viewing the current month.

## Categories

Set one optional text property in a habit note, for example `category: Health`. Boolean and numeric habits can share a category. Whitespace at the ends and differences in letter case do not create separate categories. Names are your data and stay in the language in which you entered them.

The top selector filters both calendars and charts. It appears when at least one habit has a category. The chosen filter is saved locally for this dashboard on this device. If the category is unavailable, you see All categories. Selecting All categories clears the saved filter. To show section headings or set the order, edit the dashboard properties:

```yaml
group_by_category: true
category_order:
  - Health
  - Learning
  - Leisure
```

Grouping is off by default. `category_order` controls the order and spelling in the selector with either value of `group_by_category`. When grouping is enabled, the section headings follow the same order. Unlisted categories appear alphabetically, with Uncategorized last if needed. Each group shows calendars before charts and keeps the usual ordering within each type. Diagnostics and month navigation also consider habits outside the selected filter.

## Goals per period

| Property | Value |
|---|---|
| `schedule` | `period` |
| `period_unit` | `day` for blocks of days or `week` for weeks |
| `period_length` | A positive integer number of days or weeks, up to 366 days in total |
| `period_anchor` | An anchor date in `YYYY-MM-DD` format. For week-based periods use a Monday or Sunday. Required for periods of two or more weeks |
| `target` | For a boolean habit, a positive whole number of days within the period length. For a numeric habit, a positive quantity in the habit's `unit`, including fractions |
| `hide_progress_bar` | Defaults to `false`. Set to `true` to hide the entire Current period section, including its amount, percentage, progress bar and remainder |

For a 3-day or 10-day block, set `period_unit: day` and `period_length: 3` or `10`. A blank `period_anchor` aligns day blocks with `start_date`. A one-week period with a blank anchor starts on the Monday of the habit's first week. For two weeks, set `period_unit: week`, `period_length: 2` and an anchor such as `period_anchor: 2026-11-02`. An explicit anchor aligns blocks before and after that date.

The outline shows which dates belong to the same period. When a period continues onto the next row or into the next month, the outline has open edges and square corners at the break. The tooltip on a date shows the full period. Ended periods below their goal have a black background. The result column appears for goals with `period_unit: week` and `period_length: 1`. If the grid and the goal start on different weekdays, the result appears in the row where the period ends. Past months show results for ended weeks.

Boolean targets count distinct dates marked `true`. Select a calendar date to mark it. Numeric goals sum all entries in the period, including multiple contributions on one day. The chart still shows values by date in the selected mode. Use **Add record** to select an entry date.

The Current period section appears in the current month when progress is enabled. It shows the amount, percentage and remaining quantity. Reaching the goal displays 100%, with any extra amount shown separately. Streaks count consecutive full periods at or above the goal. Misses count consecutive ended full periods below it. The current period can extend a streak when it reaches the goal. A partial first period shows progress, while streaks and totals count full periods.

Monthly, yearly and all-time totals count ended full periods by their end date. Statistics for a selected month stop at its cutoff. For example, with all three dates marked in a period from October 31 through November 2, the October view includes one mark and the period is still open. In November, all three marks are included and the closed period counts toward November's total.

Changing the target, anchor or duration recalculates existing history under the new rules. To keep the old results, start a separate habit with a new `habit_id`. A card with invalid period settings shows the problem and offers no entry controls.

## Event calendar settings

The included event note has `count_no_event: false`. Set it to `true` to show **Marked “No event”** in the selected month. It counts only explicitly recorded false dates. A true record takes precedence on a duplicate date. The other totals continue to count days with events.
