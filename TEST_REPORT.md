# Test report

## Ollama companion update

`node --test` passed 10/10 tests after the Ollama update. The companion suite exercised 14 questions spanning general knowledge, student records, progress, planning, document retrieval and follow-ups using a mocked transport. A generated PDF was extracted and its text supplied to the document workflow. Missing-model, HTTP error and transport-failure paths were tested.

Ollama 0.40.26 and `qwen3:1.7b` were installed on the host. Live checks generated answers for AI, Python, DBMS, attendance, progress, planning and document summarization. A first run exposed empty outputs caused by thinking mode and inaccurate model arithmetic. The adapter now disables thinking, limits context, and displays computed student figures directly. Run `node verify-ollama.js --server 1 3 4 5` to check the running app.

## Original MVP run

Executed with Node.js 24.24.0 using `node --test` on 31 December 2026. All seven original automated tests passed.

| ID | Description | Expected | Actual | Status |
|---|---|---|---|---|
| T01 | Plan and progress adaptation | Daily budget respected and completed work reduces remaining work | Both assertions passed | Pass |
| T02 | HTTP records and approval | Invalid input rejected, drafts approved once, stale drafts rejected, records editable | All assertions passed | Pass |
| T03 | Frontend assets | HTML, JavaScript and CSS served | All returned HTTP 200 with expected content | Pass |
| T04 | Upload and retrieval | Text uploaded, matching evidence returned, missing evidence flagged | All assertions passed | Pass |
| T05 | Simple PDF extraction | Extract text from a compressed text stream | Expected text returned by fallback extractor | Pass |
| T06 | Persistence | Profile retained after reopening SQLite | Updated name retained | Pass |
| T07 | LLM outage | Local agent still creates a plan | Simulated failure produced a local plan and trace | Pass |

JavaScript syntax checks also passed for the frontend, agent and server.

## Verification limits

The live LLM API was not called with a real key. The package registry was unreachable during dependency installation, so PDF.js extraction was not verified. The built-in simple PDF extractor was tested with a synthetic compressed stream. A browser preview could not connect to the local server from the browser environment. Interactive visual verification remains outstanding.

## Suggested manual checks

Open the app on the same Windows machine, navigate each view, add and edit a record, approve a plan, mark a session complete, and generate a revised plan. Upload a text PDF after installing dependencies and check extraction. If an API key is configured, verify a grounded answer and inspect the tool activity.
