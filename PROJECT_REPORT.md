# Academic Compass — Project report

## Abstract
Academic Compass is a local academic companion that combines a student’s assignments, exams, timetable, attendance, marks and study materials. A single agent selects tools to analyze records, retrieve evidence or propose a study plan. Students review plans before saving. SQLite preserves records and completed sessions across restarts.

## Introduction and problem
Students often maintain academic information in several places. Reconciling deadlines with preparation time and subject difficulty takes repeated effort. The formal problem statement, user stories, objectives and comparison with existing systems are in [PLAN.md](PLAN.md).

## Proposed system
The dashboard displays pending work, exams, attendance, study progress and insights. The companion routes requests to tools for planning, attendance, marks, deadlines and materials. The planner uses time budgets and dates to allocate sessions. Document retrieval returns passages with source titles. Optional LLM assistance supports routing and grounded synthesis.

## Architecture
```mermaid
flowchart LR
  U[Student] --> UI[HTML CSS JavaScript]
  UI --> API[Node HTTP API]
  API --> A[Academic agent]
  A --> T[Planning and analysis tools]
  A --> R[Document retrieval]
  A -. optional .-> L[OpenAI API]
  API --> P[PDF and text extraction]
  T --> DB[(SQLite)]
  R --> DB
  P --> DB
  API --> DB
```

The browser submits requests to the local API. The API reads or updates SQLite records. The agent reads current context and invokes the selected tool. A proposal is stored as a draft until approved.

## Agent workflow
```mermaid
flowchart TD
  Q[Student request] --> C[Read academic context]
  C --> I[Select tool]
  I --> E[Execute tool]
  E --> O[Observe results]
  O --> D{Plan proposed?}
  D -- No --> R[Respond with evidence]
  D -- Yes --> V[Review sessions and warnings]
  V --> H{Student approves?}
  H -- No --> R
  H -- Yes --> S[Check current context and save]
  S --> M[Observe completion]
  M --> Q
```

The tool activity panel exposes decisions. The agent can suggest actions independently, while saving a plan requires approval. If records change before approval, the student must generate a fresh proposal. If the optional API fails, local tools remain available.

## Database design
```mermaid
erDiagram
  SUBJECTS ||--o{ TASKS : contains
  SUBJECTS ||--o{ EXAMS : contains
  SUBJECTS ||--o{ ATTENDANCE : records
  SUBJECTS ||--o{ MARKS : records
  SUBJECTS ||--o{ CLASSES : schedules
  SUBJECTS ||--o{ SESSIONS : groups
  SUBJECTS {
    integer id PK
    text name
    integer difficulty
  }
  TASKS {
    integer id PK
    integer subject_id FK
    text due
    integer minutes
    integer done
  }
  SESSIONS {
    integer id PK
    integer subject_id FK
    text source
    text day
    integer minutes
    integer done
  }
```

The profile stores the daily budget, goals and preferences. Materials store extracted text. Drafts store proposal JSON and creation timestamps. Exams, attendance, marks and classes reference subjects. Sessions retain a source identifier for completed-work accounting.

## Requirements and implementation
The single-user application supports manual entry and editing, local persistence, document upload, planning and progress tracking. Node 24 supplies HTTP and SQLite. PDF.js handles PDF extraction when installed, with a limited local fallback. The UI uses responsive CSS and native dialogs. The agent allocates up to 45 minutes per block for seven days, accounting for completed sessions and the configured daily budget.

## Evaluation and results
Automated tests cover budget allocation, progress adaptation, HTTP validation and approval, material retrieval, simple PDF extraction, database persistence and simulated LLM failure. See [TEST_REPORT.md](TEST_REPORT.md) for observed outcomes. The optional live LLM was not evaluated with a real key.

## Conclusion and future work
The application demonstrates context retrieval, tool selection, action proposals, approval and observation in a manageable local project. Future work includes calendar synchronization, OCR, background reminders, richer semantic retrieval and multi-user support.

## References
- [Google Classroom grading help](https://support.google.com/edu/classroom/answer/6020294)
- [Todoist scheduling help](https://www.todoist.com/help/todoist/features/schedule-a-date-and-time-for-your-todoist-tasks-q7VobO)
- [Quizlet study activities](https://help.quizlet.com/hc/en-us/articles/360030841732-Studying-on-Quizlet)
- [Node.js documentation](https://nodejs.org/docs/latest-v24.x/api/sqlite.html)
- [PDF.js project](https://mozilla.github.io/pdf.js/)

## Presentation outline
1. Title and team
2. Student problem
3. Existing systems
4. Gap and objectives
5. Requirements and scope
6. Architecture
7. Agent workflow
8. Database design
9. Dashboard and planning
10. Material retrieval
11. Attendance and marks
12. Testing and results
13. Demonstration
14. Limitations and future work

## Demonstration sequence
For a 5–10 minute demo, start the app and show the seeded dashboard for one minute. Review profile and pending work for one minute. Generate a plan, explain its priorities and approve it for two minutes. Complete a session and generate a revised plan for one minute. Upload a short text file and ask a question about a distinctive term for one minute. Show attendance projections, marks and the test results for the remaining time.

## Three scenarios
1. **Exam week** — Enter an exam and a pending assignment, reduce daily time to 60 minutes, generate a plan and inspect unallocated work.
2. **Attendance concern** — Record an absence and inspect the subject percentage and next-class estimates.
3. **Revision from notes** — Upload a text file about a topic, ask about that topic and inspect the cited passage. Ask about an unrelated term to see the missing-evidence response.

## Submission checklist
- [ ] Run the application and verify the dashboard.
- [ ] Demonstrate an approved plan and a completed session.
- [ ] Demonstrate material retrieval and missing evidence.
- [ ] Run automated tests.
- [ ] Include README, planning notes, report and test report.
- [ ] Prepare slides from the outline and remove any private student data.
