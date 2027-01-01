# Academic Compass

## Decision and audience
Final title: **Academic Compass — Agentic AI Academic Companion**. The title covers planning, learning materials, attendance and performance, with an observable agent coordinating them.

The primary user is a college student balancing classes, assignments and exams. Calendars and notes keep information in separate places, while manual prioritization becomes difficult when deadlines move. Students enter subjects, weekly classes, available daily study minutes, deadlines, attendance and marks, and upload notes. They receive a dashboard, grounded material excerpts, alerts, a reviewable study plan and progress recommendations.

## Problem statement
College students often track assignments in calendars, attendance in spreadsheets, examination dates in messages and study material in separate folders. These tools help record information, but students must reconcile it when deciding what to study next. A student facing an approaching exam and an unfinished assignment may underestimate the time available, particularly when classes and subject difficulty constrain preparation. Existing productivity applications provide scheduling and reminders, and learning platforms offer study activities, yet a student may still need to connect personal workload with performance and attendance concerns. Academic Compass brings these records into a single local workspace. Its agent retrieves the student’s context, selects relevant analysis tools, proposes a time-bounded plan and waits for approval before saving it. As students record completed sessions or change deadlines, the agent can propose an updated plan and explain which constraints affected its choices. Material questions use uploaded text as evidence and acknowledge missing information. The goal is to support informed student decisions while preserving control over academic records and commitments.

One sentence: Students need a way to reconcile deadlines, learning needs and limited time into an adaptable, evidence-aware academic plan.

## Requirements and stories
Functional requirements include editable profile and subjects, classes, attendance, exams, assignments, marks, document upload and retrieval, plan proposals and approval, session completion, and insights. Local persistence, responsive layouts, understandable errors and bounded processing are non-functional requirements.

1. As a student, I can record an exam and receive a plan within my daily time budget.
2. I can upload notes and ask a question with source excerpts.
3. I can log attendance and see the projected effect of a missed class.
4. I can record marks and identify subjects needing attention.
5. I can mark a session complete and request a revised plan.

## Existing systems and gap
- Google Classroom supports assignment grading and feedback. Its documented teacher workflow focuses on classwork. The proposed companion combines manually entered personal records across subjects. [Classroom help](https://support.google.com/edu/classroom/answer/6020294)
- Todoist supports scheduling and recurring tasks. Its task workflow leaves academic difficulty and attendance interpretation to the user. [Todoist help](https://www.todoist.com/help/todoist/features/schedule-a-date-and-time-for-your-todoist-tasks-q7VobO)
- Quizlet provides study guides and practice tests from materials. Its documented study workflow centers on learning content. Academic Compass connects material retrieval to a personal workload and approval-based planning. [Quizlet help](https://help.quizlet.com/hc/en-us/articles/360030841732-Studying-on-Quizlet)

These are comparisons of documented workflows, with no claim that competitors lack all overlapping features.

## Objectives and scope
1. Persist and retrieve seven categories of academic records locally.
2. Allocate study sessions within the configured daily minute budget over seven days.
3. Expose tool choices, evidence and approval for every plan proposal.
4. Return source excerpts for material questions and flag missing matches.
5. Verify validation, persistence, planning and approval with automated tests.

The MVP serves one student on one local machine. Manual records and text or text-layer PDFs are supported. The agent reads context and drafts plans autonomously. Saving a plan requires approval. Reminders appear in the app. College integrations, OCR, background notifications, multi-user accounts and official academic decisions are outside scope.

## Architecture
Browser HTML/CSS/JavaScript → local Node HTTP API → agent tools → SQLite. The document tool extracts text and retrieves matching passages. An optional LLM interprets requests; the local agent remains available when no API is configured. The planner uses deterministic allocation so limits can be checked. Node 24 supplies HTTP and SQLite without a framework. PDF.js handles text-layer PDFs.

## Agent loop
Request → read profile and records → choose planning, insights or material retrieval → execute tools → inspect results and capacity warnings → return evidence and proposal → student approves → persist sessions → observe completion → replan on request. A chatbot alone would not maintain records, enforce time budgets or execute approved changes.

## Demonstration
A student enters two exams and an assignment with 90 minutes available per day. The agent ranks deadlines and difficulties, drafts sessions and reports unscheduled work. The student approves, completes a session, then requests a revised plan. Uploaded notes supply evidence for a separate question.
