# Obsidian Habit Dashboard

[Русский README](README.ru.md) · [English Help](docs/en/Help.md) · [Publishing](docs/PUBLISHING.md)

An offline habit dashboard for Obsidian Desktop, using **Dataview only**, SVG and a CSS snippet. One shared implementation provides Russian and English interfaces. No translation patch or additional chart plugin is required.

## Install

1. Back up your Obsidian Vault.
2. Download `habit-dashboard-v1.6.10.zip` and extract its contents into your Obsidian Vault, including the hidden `.obsidian` folder.
3. Enable Dataview JavaScript Queries and the `habit-dashboard` CSS snippet, then open `Habit Dashboard/Dashboard.md`.

The ZIP includes detailed instructions, both Help languages, three example calendars and one numeric tracker with data for the build month and the two previous months.

The GitHub-generated **Source code** archive is for development; build it first using the commands below.

## Language and data safety

```yaml
language: en
week_start: monday
date_format: "YYYY-MM-DD"
habits_folder: "Habits"
cssclasses:
  - habit-dashboard-page
```

Change only `language` to switch UI languages. Without `date_format`, dates display as `YYYY-MM-DD` in English and `DD.MM.YYYY` in Russian. **Keep your existing habits_folder and date_format.** Russian installations retain `Привычки`; English installations retain `Habits`. Switching language does not rename files, translate personal habit names/units, or modify history. Existing Russian notes with `## Журнал` and English notes with `## Journal` work in either UI language. Stored keys stay `habit_id`, `habit_type`, `start_date`, `date`, `value`, etc.; dates stay ISO and numbers use a point.

For an existing Vault, back up first and replace the dashboard, both `Help.ru.md` / `Help.en.md` and CSS. Preserve your dashboard properties and personal habit files. Do not extract demos over existing journals. No data migration is needed.

## Features

- Categories filter calendars and graphs together, with optional grouping and a custom order.
- Goals for calendar weeks and fixed day blocks, with current progress and period streaks.
- An event calendar with month, year and lifetime counts, and an optional No event count.
- Responsive 3/2/1-column calendars; theme-aware colors and note-specific margins.
- Click a calendar day: Done, Not done, Cancel. Duplicate dates remain visible with OR and diagnostics; only editing that duplicated date requires manual cleanup.
- Numeric Add record button with date, nonnegative quantity, fractions and explicit zero. Repeated dates append separate rows and sum. The graph has no click/tap action.
- Daily, monthly cumulative and 7-calendar-day average charts; missing observations remain gaps, while recorded zero stays an observation. Graph height 190 px and scale text 11 px remain constant.
- Calendar and numeric history show totals and longest streaks as of the selected month. Week layouts can start on Monday or Sunday.
- Month navigation bounded by the earliest valid start month and current month.
- Confirmed-only updates, no layout-shifting save banners, compact log rows, concurrent-edit protection, and manual source access.

## Develop and build

Node.js **22 or newer** is needed for development only. There are **no npm dependencies**, so no install step is needed.

```sh
npm run validate:locales
npm test
npm run build
```

`npm test` validates translations, builds the unified package and runs regression tests. It uses fixed-date English and Russian fixtures in `dist/fixtures/`. `npm run build` builds the English-default install package. `dist/` contains the install ZIP, SHA256 checksums, release notes and the unpacked `en/` tree. `dist/BUILD.json` records the shared-source hash. ZIP generation uses Node built-ins and is deterministic for a given build date.

```text
src/                 Shared calculations, editor, view, i18n and CSS
locales/             ru.json and en.json
examples/            One canonical demo history with localized labels
scripts/             Validation, packaging and test commands
tests/              Regression, localization and package tests
docs/ru/ + docs/en/  Help and installation/acceptance templates
.github/workflows/   CI and draft-release automation
```

Documentation templates use `{{...}}` values; builds fill them with actual package paths and version. The unified package supports both languages offline. Help starts with switching instructions. Rename habit files freely inside their configured folder; `habit_name` controls the displayed name, while `habit_id` remains stable.

## GitHub workflow

Use `main` as the shared branch. Feature branches are temporary; there are no permanent language branches. CI tests on Node 22/24 and uploads the single install ZIP as an artifact. Pushing a tag matching `package.json`, e.g. `v1.6.10`, builds/tests and creates a **draft** release containing the install ZIP and checksums. See [publishing instructions](docs/PUBLISHING.md).

## Verification and scope

[English acceptance checklist](docs/en/TESTING.md) · [Русская приёмка](docs/ru/TESTING.md) · [Validation report](VERIFICATION.md)

Mocked tests do not replace real Obsidian checks for indexing, file APIs, themes, native date pickers and touch input.

A project license has not been selected; choose one before offering reuse permissions in a public release.
