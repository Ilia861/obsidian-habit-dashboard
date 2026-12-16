# 1.6.10

- Both Help notes include categorized templates for daily, numeric, event and period habits. The two period templates cover boolean and numeric goals.
- Help explains period cutoffs and open calendar edges, week results, custom habits folders and how to check an unconfirmed save.

# 1.6.9

- Period outlines stay open across months when a period continues before or after the displayed grid.

# 1.6.8

- Period outlines have open, square edges where a period continues onto the next calendar row.
- The install ZIP includes data for all four examples for the build month and the two previous months.
- Diagnostics explain when a boolean goal exceeds the period length, showing the goal and the supported maximum in English and Russian.

# 1.6.7

- Period cards keep Start immediately above Current streak in the statistics list. Current progress appears above the complete list.

# 1.6.6

- `hide_progress_bar: true` hides the entire current-period progress section. Habit statistics remain available.

# 1.6.5

- Period habit notes can hide the progress bar with `hide_progress_bar: true`. The example and templates default to `false`.

# 1.6.4

- Keep the dashboard visible while Dataview reloads it after a journal update.
- Preserve navigation during refresh and defer replacement while an entry dialog is open.

# 1.6.3

- The event demo and Russian Help template include the disabled `count_no_event` checkbox by default.

# 1.6.2

- Numeric cards show completed days and sums in month-then-total order, with the unit from the habit note.
- Historical numeric totals and longest streaks stop at the last day of the selected month. Live counters appear in the current month.

# 1.6.1

- A dashboard opened after reinstall reads each habit's saved properties before rendering, so a stale indexed start cannot prevent editing valid dates.
- The Russian Help includes a ready-to-use event calendar template in the habit creation section.

# 1.6.0

- Calendar summaries share start, selected-month, year and lifetime rows, with past-month cutoffs.
- Past daily and period calendars show the longest streak as of the chosen month. The current period progress bar appears in the current month.
- Event calendars can count explicit No event marks for the selected month.
- The dashboard supports Monday and Sunday week layouts. A weekly goal can have an explicit Monday or Sunday anchor.
- Russian installation instructions use consistent Obsidian vault terminology.

# 1.5.3

- Read the dashboard note's saved properties on startup so an older language in the index cannot override a reinstalled note.
- Remember the selected category in Obsidian for each dashboard on the device.

# 1.5.2

- Current period progress uses a compact line that wraps when space is limited.

# 1.5.1

- Shorter event statistics labels.
- Read-only current period progress and weekly totals. Calendar dates open the entry dialog.
- Outlined calendar periods with a black background for ended periods below target.
- Optional anchor for day blocks, with the habit start as the default.
- Russian date display defaults to `DD.MM.YYYY` when no format is configured.
- Bilingual installation READMEs open with the backup recommendation.

# 1.5.0

- Categories with filtering, optional grouping and custom order.
- Boolean and numeric goals over calendar weeks and fixed day blocks.
- Period progress, streaks and misses with separate rules for unfinished and partial periods.
- Event calendars with neutral marks and week, month and year totals.
- Updated bilingual installation package and Help.

# 1.4.1

- One English-default installation ZIP with both languages included.
- First-line switching instructions in both Help files.
- Document Russian filenames, `habit_name`, stable `habit_id`, and independent data paths.
- Preserve Russian legacy compatibility fixtures internally without a separate Russian release archive.

# Changelog

## 1.4.0

- One shared source implementation and 106 validated RU/EN translation keys.
- `language` controls UI independently of date_format and habits_folder.
- Both journal headings work with either language; existing files are not translated or renamed.
- Two deterministic install ZIPs from the same source, localized demos, bilingual Help, SHA256 and shared-source manifests.
- GitHub CI and a version-tag workflow that prepares a draft bilingual release.
- Retains the 1.3.5 behavior: safe startup, bounded months, visible OR duplicates, compact record rows, numeric append/sum input, confirmed-only quiet updates, constant chart height and theme-aware layout.

Earlier development artifacts are retained outside this repository; current behavior and upgrade instructions are in README/Help.
