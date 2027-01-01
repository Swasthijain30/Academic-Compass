# Academic Compass

An agentic academic companion for a single student. It connects deadlines, exams, attendance, marks, timetables and study materials to a reviewable study plan.

## Run on Windows with VS Code

Install Node.js 24 or newer, open this folder in VS Code and run these commands in PowerShell.

```powershell
node --version
npm install
Copy-Item .env.example .env
npm start
```

Open http://127.0.0.1:3000. Stop the server with Ctrl+C. The first launch creates `academic.sqlite` with fictional sample records dated relative to the current day. Subsequent launches keep your changes. To start with a fresh demo, stop the app and move the database file to a backup location before restarting.

The application can also run without installing dependencies using `node --env-file-if-exists=.env server.js`. In that mode a limited built-in PDF extractor handles simple text PDFs. Installing dependencies enables PDF.js for broader PDF support.

## Local AI with Ollama

The companion uses Ollama’s OpenAI-compatible chat endpoint at `http://localhost:11434/v1` with `qwen3:1.7b` by default. No API key is required.

On Windows, install [Ollama](https://ollama.com/download/windows), then open a new PowerShell window.

```powershell
ollama pull qwen3:1.7b
ollama list
npm start
```

Open http://127.0.0.1:3000 and select AI Companion. Ollama normally runs in the background. If it is stopped, launch Ollama from the Start menu or run `ollama serve` in a separate terminal. Edit `.env` to override `OLLAMA_BASE_URL` or `OLLAMA_MODEL`, then restart the Node server. The model download is approximately 1.4 GB. CPU inference may take time on integrated graphics laptops.

Recent conversation turns, relevant academic records and retrieved document passages are sent to the configured Ollama endpoint. The last 12 turns are held in the browser session and cleared on reload. If Ollama or the model is unavailable, the interface displays a notice. Local planning, record analysis and source excerpts remain available where applicable. General answers require the running local model.

Run `node --test` to check routing, conversation history, PDF grounding and error handling. The automated LLM tests use a mocked transport. Run `node verify-ollama.js` with Ollama and the model running for live checks.

## Using the workspace

1. Open Student profile to edit your name, daily study budget, goals, subjects and weekly timetable.
2. Add assignments and exams under Exams & tasks. Enter estimated work or preparation minutes.
3. Record attendance and marks in their respective views.
4. Upload TXT, Markdown or text-layer PDF files in Study materials. Use Summarize or ask the companion about a specific term.
5. Generate a plan from Overview or Study planner. Review the proposed sessions and warnings, then approve to save.
6. Mark sessions complete in Study planner. Generate another plan to account for completed work or changed deadlines.

The dashboard uses recorded data. In-app alerts are derived from deadlines, attendance and marks. Each subject’s attendance view estimates the result of attending or missing the next class.

## How the agent works

The agent reads the profile and academic records, routes requests to planning, attendance, performance, deadline or material tools, and returns results with a tool activity trace. The optional LLM assists request routing and evidence-based material answers. Local rules remain responsible for allocation and record changes. The planner ranks work using deadline proximity, difficulty, assignment urgency and recent marks. It allocates blocks of up to 45 minutes across seven days within the daily budget, accounts for completed work and reports unallocated minutes.

Proposals are stored separately until approved. Approval checks the proposal against current records, replaces future incomplete sessions and preserves completed sessions. Completing a study session does not automatically mark an assignment submitted.

## Project files

```text
index.html        Application shell and editing dialog
style.css         Responsive interface
app.js            Navigation, forms, dashboard and companion
server.js         HTTP API, validation, SQLite schema and sample data
agent.js          Planning, analysis, retrieval and optional LLM tools
pdf.js            PDF.js integration and limited local PDF fallback
app.test.js       Automated tests
package.json      Runtime and dependency declarations
.env.example      Configuration example
PLAN.md           Project planning and gap analysis
PROJECT_REPORT.md Architecture, evaluation and demonstration guide
TEST_REPORT.md    Test cases and observed results
```

## Tests

```powershell
npm test
```

Or run `node --test` without npm. Tests use temporary or in-memory databases and do not alter the demo database.

## Limitations

This is a local, single-user demonstration. There is no college system integration, account management, OCR, background notification service or automatic assignment submission. Simple PDF fallback supports common text operators and Flate streams only. PDF.js is recommended for complex text fonts. Extracted PDFs are limited to 150 pages and uploads to 5 MB. The local material tool returns matching passages and extractive summaries. It cannot answer questions absent from the uploaded text. External LLM behavior requires a configured key and network access.

See [PROJECT_REPORT.md](PROJECT_REPORT.md) for diagrams, slide outline and demonstration scenarios.
