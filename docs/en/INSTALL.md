# Obsidian Habit Dashboard {{version}}

[Русская инструкция](README.ru.md)

## Installation

1. Back up your Obsidian Vault.
2. Extract the contents of this ZIP into your Obsidian Vault, including the hidden `.obsidian` folder.
3. Enable the Dataview community plugin and **Enable JavaScript Queries** in its settings. No other plugin is required; runtime use is offline.
4. Enable `habit-dashboard` under Settings → Appearance → CSS snippets. If your Vault uses another settings-directory name, copy the CSS into that directory's `snippets` folder.
5. Open `{{folder}}/{{dashboardName}}` in Reading view or Live Preview.
6. Use **Help** at the top. The three example calendars and the numeric habit have records for the build month (`{{demoMonth}}`) and the two previous months. If you install later, use **Previous** to reach the examples.

The package is ready to use: no JavaScript edits, npm, internet access, extra translation patch or Node.js installation is needed in Obsidian.

## Switch language without moving data

Keep `habits_folder: "{{habitsFolder}}"` and your `date_format`; change only `language: en` to `language: ru`. Both translations and both Help files are bundled. Names, units, paths, YAML keys and history remain unchanged. If `date_format` is omitted, English displays dates as `YYYY-MM-DD` and Russian as `DD.MM.YYYY`. A specified format takes priority.

## Update an existing installation

Back up your Vault. Replace your existing dashboard note with this version's dashboard code, and copy `Help.en.md`, `Help.ru.md` and `.obsidian/snippets/habit-dashboard.css`. Preserve your dashboard properties, especially `habits_folder`, `date_format` and `language`. An existing Russian installation should keep `habits_folder: "Привычки"`; do not point it at the English demo folder by mistake. You may keep your existing dashboard filename. Re-enable the CSS snippet and reopen the note.

**Do not overwrite your personal habit folder with demo files.** There is one package, with English defaults and both interface languages included. For an existing Vault, change the language property and preserve its existing folder setting instead.

For source, automated tests and build instructions, use the project repository/source ZIP. Real Obsidian acceptance checklists are in `docs/en/TESTING.md` and `docs/ru/TESTING.md` in the sources; build metadata stays outside the installation package.
