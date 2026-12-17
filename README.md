# Applyline

A single-user MERN job tracker for students managing internship and job applications. Keep the role, stage, interview notes and next follow-up together. Open **Follow-ups due** each morning to see which recruiters to contact.

![Applyline dashboard with fictional application data](docs/desktop.png)

[View the mobile layout](docs/mobile.png)

## Run locally

Use Node.js 24 with npm and a running MongoDB instance. From the project root, run the following commands. Skip the Docker command if MongoDB is already listening on port 27017.

```sh
docker compose up -d mongo
npm ci
npm run build
npm start
```

Open http://127.0.0.1:3000. The first launch starts empty. Express serves the React build and API together. Rebuild after frontend changes and restart after server changes. Stop with Ctrl+C. If you used Compose, run `docker compose down` to stop MongoDB. The named volume retains your data.

For custom settings, copy `.env.example` to `.env` and edit PORT or MONGODB_URI. Include the database name in the URI. Keep real credentials out of Git. If startup fails, check that MongoDB is running and the selected port is free.

## Try it in two minutes

1. Add an application for a software internship. Choose Applied, set today's follow-up date and save.
2. Select Follow-ups due. Search by company, role or location. Sort by the earliest follow-up or company name.
3. Use the pencil to record an interview and add preparation notes. Reload to verify the update persists.
4. Change the stage to Offer or Closed. The item leaves the reminder queue. The stored date stays available if you reopen it.
5. Open the editor and select Delete. Cancel to keep the record or confirm to remove it permanently.

Counts reflect all records. The table combines the selected stage with search. Saving restores the default view so the changed record appears first.

## Architecture and decisions

- **React 19 and Vite** — `src/main.jsx` derives the counts and filtered table from one list. `Editor.jsx` handles the modal form and confirmation. `api.js` wraps fetch and checks HTTP errors before changing UI state.
- **Node.js and Express 5** — `server/index.js` connects to MongoDB before listening. `server/app.js` accepts a collection so tests can use isolated data. Zod validates the complete input, trims strings and rejects unexpected fields. The server controls IDs and timestamps.
- **MongoDB** — one document per application in `applyline.applications`. A compound index supports recent-first ordering with an ID tie-breaker. Each update is a single document operation. The UI uses the saved response to avoid a second read.
- **Dates** — follow-ups use validated YYYY-MM-DD strings. This keeps calendar days stable across time zones and makes string comparison chronological. The browser compares against its local day. Creation and update times are BSON dates.
- **Shared rules** — `shared/stages.js` defines Saved, Applied, Interview, Offer and Closed. A job is due if its date is today or earlier and its stage is active.

### API

| Method | Path | Success |
| --- | --- | --- |
| GET | /api/applications | 200 array |
| POST | /api/applications | 201 saved record |
| PUT | /api/applications/:id | 200 updated record |
| DELETE | /api/applications/:id | 204 empty response |

POST and PUT accept a JSON object. Send all editable values on PUT. Omitted optional fields reset to empty strings.

```json
{
  "company": "Example Studio",
  "role": "Frontend Intern",
  "stage": "Applied",
  "location": "Remote",
  "followUp": "2027-01-15",
  "notes": "Ask about the technical interview."
}
```

Company and role must have 1–100 characters after trimming. Stage is required. Location allows 100 characters and notes allow 1,500. Errors return an error message under `error`. Invalid input or malformed IDs return 400, missing records 404, oversized bodies 413, wrong media types 415 and unexpected server failures 500.

## Verification

Start MongoDB first. Tests start their own Express server on a free port and drop only their randomly named collections in `applyline_tests`. For another test server, set TEST_MONGODB_URI in the shell. The tests do not load .env.

```sh
npm test
npm run build
npm run browser
```

The browser test needs Chromium. Set CHROME_PATH to your browser executable if it is outside /usr/bin/chromium. For example, in Windows PowerShell use the following if Chrome is installed at this path.

```powershell
$env:CHROME_PATH = "C:\Program Files\Google\Chrome\Application\chrome.exe"
npm run browser
```

API tests cover database writes and reads, edits, missing records, validation and deletion. Playwright exercises the built UI, refresh persistence, filtering, sorting and desktop/mobile widths. To recreate the demo images run `npm run browser -- --screenshots`. The sample records are fictional and stay in the temporary test collection.

## AI development experience

Codex assisted with implementation and automated testing. The [Code0 extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) is recommended in the VS Code workspace. **Code0 usage is pending.** The following four activities are a plan for a signed-in development session. No Code0 output or outcome has been claimed.

| Activity | Ask Code0 | Independent check | Code0 finding and final decision |
| --- | --- | --- | --- |
| Trace a save | Trace Editor submission through the API to MongoDB and back. Where could a failed request lose user input? | Stop the API after opening the editor, try Save and inspect the form values. | Pending |
| Review validation | Review the rejected PUT test and suggest another case involving missing required fields. | Send an invalid edit and verify the original MongoDB document remains unchanged. Run npm test. | Pending |
| Check reminder logic | Review local date comparisons and suggest boundary cases for active and closed records. | Compare yesterday, today and tomorrow with Offer and Closed, then run the browser suite. | Pending |
| Improve mobile usability | Inspect the narrow layout and suggest an accessible improvement for long role names. | Test at 360px with a long role and keyboard navigation. Inspect focus and overflow. | Pending |

## Limits

Designed for one local user on a trusted machine. There is no authentication or account isolation. Keep the service on loopback. The app loads all records and filters in memory, so large teams would need server-side pagination. Concurrent edits use last-write-wins. Reminders appear only inside the app.
