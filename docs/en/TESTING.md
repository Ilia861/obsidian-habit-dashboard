# Acceptance checks — {{version}}

Automated tests and locale/build validation are in the source repository. Browser mocks do not prove real Obsidian integration. Test a copy of your Vault before replacing your working installation.

- Enable Dataview, JavaScript Queries and the CSS snippet. Open `{{folder}}/{{dashboardName}}` and confirm 3 calendars plus 1 numeric chart.
- Open the two months before the build month and verify that all four examples have records and show historical statistics.
- Switch `language` between ru/en while keeping habits_folder/date_format. Verify labels, diagnostics, dialogs, weekday/month names, number labels and Help; habit names/units and all source files must remain unchanged.
- Open startup immediately after a new install/index refresh. If current note metadata is unavailable, the known context path should be used; unknown context should show a controlled message rather than guessing another active note.
- Previous stops at the oldest configured start month; Next stops at the current month. Add/remove an older habit and verify boundaries after indexing.
- Boolean Done/Not done changes one value; absent dates append consecutive list rows. Cancel/Escape and source links never write. Future/pre-start dates are disabled.
- Duplicate boolean dates remain visible with OR and diagnostics; the same date counts once. Only editing the duplicated date is blocked; other days work. Numeric duplicates continue to sum.
- Add 5, 5 and 20 on one numeric date: three rows and daily sum 30. Test zero, decimal comma/point, validation, chosen date, source links and all chart modes. Graph taps/clicks must do nothing.
- Verify data appears only after confirmed saving, without saving/saved banners or vertical jumps. Concurrent edits, duplicate clicks, moved files and failed writes must not overwrite history.
- Both `Journal` and `Журнал` headings are editable in both languages. Existing headings/comments/newlines must remain intact; a new journal uses the current language.
- Light/dark themes, narrow panel, keyboard and touch input, modal focus, 3/2/1 calendar columns, full-width graph with 190 px height and 11 px scale text.
- Disable network and confirm runtime functionality. Check real Dataview indexing after editing and reopening a note.

## Categories, period goals and events

- Use a 3-day period with a start of September 1, 2026 and a blank anchor. In both week layouts, verify an open right edge on October 31 and November 30 and an open left edge on November 1. Inspect the date tooltip to confirm the full period.
- Set a binary goal to 3 for a 2-day period. Switch the dashboard language and check that the diagnostic displays both values and suggests reducing the goal to 2 days or extending the period.

- In dashboard Properties, add and reorder a `category_order` list. Toggle `group_by_category`. Check that filtering can show a calendar and a chart together and hides itself if no categorized notes remain.
- At 1366×768 and in a narrow split pane, check a 3-day period, a 10-day period crossing a month and a two-week period. Check readable date buttons, the weekly result column, visible continuation marks and no horizontal overflow.
- Edit a period by clicking a date. Verify progress after a confirmed save and a numeric sum with repeated entries on one date using Add record. Check that neighboring period outlines are distinct, completed periods below target have a black background, and the progress section opens no dialog.
- In an event card, record true and false, leave another day blank, and check all four rows. Switch months to check the cutoff, and inspect the written journal for compact ISO records.

- Replace a previously Russian dashboard with the English package at the same path. On first opening, verify that the interface and Help are English. Select a category, close the note, then restart Obsidian and verify that the filter is still selected.

- Switch between `week_start: monday` and `week_start: sunday` in the dashboard properties. Compare the first day column and event week totals. Check that a Monday-anchored goal retains its period borders and totals while the grid shifts.
- Browse from the current month to a past month. Check Start, Year and Total on all calendars, historical longest streaks on daily and period cards, and the absence of live counters and progress in history. Compare totals for a period that ends in the next month. Enable `count_no_event` on an event note and verify that only explicit No event dates count.

- Replace the dashboard and event note at their original paths. Reopen with the new note, compare its `start_date` against Start on the card, then save one available calendar date and inspect the journal.

- With a numeric habit, navigate to a past month. Check the longest streak, done and not-done days, and monthly and all-time sums with the note’s unit. Save a record in the current month while viewing history and check that the earlier totals do not change.

- After saving a calendar or numeric record, wait for Dataview to refresh. The dashboard should remain visible and retain the selected month, category and chart mode. Open an entry dialog during another refresh and verify that it stays open.
