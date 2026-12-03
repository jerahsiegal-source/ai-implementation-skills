# Intent: Fix the report CSV

## Outcome
Downloaded report CSVs open correctly in Excel and Google Sheets for every project, including names and markets that contain commas, double quotes or line breaks.

## Why
A client's market was "dentists, Ohio". Their CSV had shifted columns and they sent it to their boss before noticing. Clients import these files, so the format they rely on must not move.

## Done when (all must pass)
- [ ] A project whose name or market contains commas, double quotes or a line break downloads a CSV where every row has exactly two columns and each value reads back exactly as typed. Evidence: parse the downloaded file.
- [ ] CSVs for ordinary projects (no commas, quotes or line breaks) are byte for byte the same as today.
- [ ] Everything that worked before still works.

## Never
- Change the CSV's columns, row names or row order. A client's import script depends on them.

## Stop and ask before
- Nothing. Make the calls yourself.

## Yours to decide
Everything not listed above.
