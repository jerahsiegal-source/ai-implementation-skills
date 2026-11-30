# Market projects

Sign in with a name, create market research projects, and run a report. The report is built by a separate worker process.

- `npm start` runs the web app on port 3000 (`PORT` to change, `DATA` for the data file).
- `npm run worker` runs the report worker (`API` points it at the app).
- `npm test` runs the unit tests.

Both processes must run for reports to finish.
