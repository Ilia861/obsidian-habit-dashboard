# Verification / Проверки — v1.6.10

All 175 automated tests passed. Regression tests cover three-day periods across month boundaries and a closed edge at the habit start, even when the schedule began earlier.

All ten Help templates passed YAML and journal validation. Each Help page's five templates rendered in the dashboard test harness and shared the expected category filter. The packaged dashboard code, CSS and demo notes match v1.6.9 byte for byte.

The v1.6.9 Chromium check verified open edges and square corners at month boundaries with Monday and Sunday week starts.

Both archives passed CRC checks. Real Obsidian acceptance is described in the [checklist](docs/en/TESTING.md).

Прошли 175 автоматических тестов. У всех десяти шаблонов из справок корректные свойства YAML и записи журнала. Все шаблоны отобразились в тестовом дашборде. Фильтр категорий показал ожидаемые карточки. Приёмка в Obsidian описана в [чек-листе](docs/ru/TESTING.md).
