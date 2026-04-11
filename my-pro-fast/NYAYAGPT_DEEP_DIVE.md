# NyayaGPT: Agentic AI Legal Assistant
## Complete Project Explanation — Concepts, Architecture & Code

**Purpose of this document:** A deep-dive explanation of every concept, module, algorithm, and design decision in the NyayaGPT project. Written so that anyone — from a beginner to an interviewer at a top AI company — can fully understand what was built and why.

---

### Table of Contents
1. What is NyayaGPT?
2. The Problem We’re Solving
3. Why a Multi-Agent System (CrewAI)?
4. Project Architecture Overview
5. Module 1 — The AI Brain (Agents & Crews)
6. Module 2 — Backend Engine (FastAPI & MongoDB)
7. Module 3 — User Interfaces (React & Streamlit)
8. Module 4 — RAG & Vector Database
9. Advanced Features Deep Dive
10. Data Flow — End to End
11. Interview Q&A

---

### 1. What is NyayaGPT?
**NyayaGPT** is a next-generation AI Legal Assistant designed to democratize legal access. It allows users to describe a legal issue in everyday English or Hindi (via voice or text), and processes that story through a sophisticated AI pipeline. 

Instead of just chatting like a standard LLM, NyayaGPT acts as an automated law firm:
- **Analyzes** the raw story.
- **Identifies** relevant Indian Penal Code (IPC) sections.
- **Classifies** the case severity and type (Civil vs. Criminal).
- **Drafts** formal, official legal documents (like an FIR to a police station) ready for download.

### 2. The Problem We’re Solving
The justice system is highly inaccessible to the average citizen.
1. **The Translation Gap:** Citizens speak in emotional narratives ("He stole my bike and slapped me"), but police and courts require highly structured, statute-based language.
2. **The Formatting Gap:** Walking into a police station with a handwritten note is often rejected. FIRs and legal notices require standard templates.
3. **The Hallucination Problem:** Standard ChatGPT often invents fake laws or gives overly generic, unenforceable legal advice.

**Our Solution:** An orchestrated multi-agent system combined with Retrieval-Augmented Generation (RAG) strictly grounded in actual IPC data.

### 3. Why a Multi-Agent System (CrewAI)?
**Why not just use a single large prompt with Gemini?**
If you ask one LLM to "read this story, find the IPCs, give advice, and write an FIR," its attention becomes divided. It tends to skip steps, hallucinate sections, or write the FIR in a conversational, unprofessional tone.

**The CrewAI Advantage:**
We split the task into specialized "Agents," mimicking a real law firm:
- **The Paralegal (Case Intake Agent):** Only cares about structuring the messy user story into cold, hard facts.
- **The Legal Researcher (IPC Agent):** Only cares about mapping facts to specific IPC sections.
- **The Senior Partner (Advisory Agent):** Reviews facts and IPCs to decide the legal strategy and action plan.
- **The Drafter:** Takes the strategy and strictly writes formal document templates.

This separation of concerns drastically improves accuracy, reduces hallucinations, and allows us to debug exactly where the AI went wrong.

---

### 4. Project Architecture Overview

```text
my-pro-fast/
├── backend/               ← FastAPI Server: The Engine
│   ├── main.py            ← Core API Router (Analyze, Draft, Transcribe)
│   ├── auth.py            ← Authentication System
│   ├── database.py        ← MongoDB connection
│   └── template_filler.py ← Injects AI outputs into Word (.docx) templates
│
├── frontend/              ← React + Vite Web App: Modern Client
│   └── src/               ← UI Code, Tailwind CSS
│
├── app.py                 ← Alternative Streamlit Prototype UI (Voice/Text)
├── crew.py                ← AI Orchestration: Defines the "Crews"
├── agents/                ← Definitions of each AI persona
├── tasks/                 ← Instructions assigned to each agent
└── ipc_vectordb_builder.py ← RAG Pipeline to digest IPC codes
```

---

### 5. Module 1 — The AI Brain (Agents & Crews)
Located in `crew.py`, `agents/`, and `tasks/`. We split processing into two distinct automated phases to optimize speed and cost.

#### Phase 1: Advisory Crew
When the user clicks "Analyze", this crew spins up:
1. **Case Intake Agent:** Cleans the input. 
2. **IPC Section Agent:** Searches the IPC database to find exact legal violations.
3. **Advisory Agent:** Outputs a strict JSON format evaluating the case:
```json
{
  "severity": "High",
  "case_type": "Criminal",
  "recommended_action": "File FIR immediately",
  "ipc_sections": ["IPC 378 (Theft)", "IPC 323 (Voluntarily causing hurt)"],
  "immediate_steps": ["Visit local station", "Preserve CCTV footage"]
}
```

#### Phase 2: Drafting Crew
Activated only if the user requests a document:
1. **Legal Drafter Agent:** Receives the structured data from Phase 1 and drafts formal prose intended for printing and signing.
2. **Lawyer Notifier Agent:** Prepares professional email templates if the user wants to forward the case to a human attorney. 

*(Note: Precedent Agent is conditionally included to search past case law, minimizing API costs when not strictly needed).*

---

### 6. Module 2 — Backend Engine (FastAPI & MongoDB)
Located in `backend/main.py`. This is a high-performance REST API built with FastAPI.

- **Audio Transcription (`/transcribe`):** Uses the Groq API (`whisper-large-v3`) to process voice notes. We moved from local `faster-whisper` to Groq to prevent CPU deadlocks on Windows and achieve near-instant transcription.
- **Analysis Endpoint (`/analyze`):** 
  - Validates user input.
  - Checks if the exact query was asked before (Cache Bypass).
  - Triggers the `Advisory Crew`.
  - Saves the structured JSON output into MongoDB.
- **Drafting Endpoint (`/draft`):** Takes a `case_id`, retrieves the stored context, runs the drafting crew, and utilizes `template_filler.py`.
- **Template Filler:** Uses `python-docx` to map the AI's variables (complainant name, police station, incident summary) into a pre-formatted `FIR_Template.docx`, converting it back to text/PDF for the user.

---

### 7. Module 3 — User Interfaces
The project supports two interfaces:

1. **React + Vite Frontend (Production):**
   - High-performance, component-based modern UI.
   - Handles JWT authentication.
   - Smooth skeleton loaders and state management for multi-stage AI loading.
2. **Streamlit App (`app.py` - Prototype):**
   - Built for rapid testing.
   - Integrates `audio_recorder_streamlit` for voice capture directly in the browser.
   - Uses `st.session_state` to step the user through Phase 1 (Advice) and Phase 2 (Drafting) seamlessly.

---

### 8. Module 4 — RAG & Vector Database
Located in `ipc_vectordb_builder.py`.

Standard LLMs aren't updated with the latest hyper-specific local laws. We use **Retrieval-Augmented Generation (RAG)**:
1. We ingested raw IPC JSON/PDF files (`ipc.json`, `ipc_hindi.json`).
2. We embed these laws into high-dimensional vectors and store them in a local Vector DB.
3. When a user says "he hit me," we embed that phrase, perform a cosine-similarity search, and retrieve "Section 323". We then feed *only* those specific sections to the CrewAI agents, preventing hallucination.

---

### 9. Advanced Features Deep Dive

#### Advanced Caching (Cost & Time Saver)
AI is slow and APIs cost money. If a user asks "My neighbor's dog bit me," the backend uses `normalize_query()` to strip punctuation and lowercase the text. 
It checks a fast TTL (Time-to-Live) memory cache or MongoDB. If a match is found, it returns the stored analysis instantly, bypassing the expensive 30-second CrewAI process.

#### Fault-Tolerant JSON Parsing
LLMs are notorious for wrapping JSON inside markdown blocks (````json { ... } ````).
The `parse_advisory_text()` function in `main.py` uses Regex to aggressively hunt down the JSON block, strip the markdown, and safely parse it. If parsing fails, it gracefully falls back to Regex string matching to extract `Severity:` and `Action:` parameters, guaranteeing the app never crashes on a bad AI response.

#### Multilingual Processing
The user can select "English", "Hindi", or "Both". The system handles Hindi via:
1. Groq Whisper's multi-language recognition for ASR.
2. Passing the language preference down into the CrewAI prompts, forcing Gemini to generate the final legal advice and drafts natively in the requested language.

---

### 10. Data Flow — End to End
Here is exactly what happens when a user speaks into the microphone:

1. **Voice Capture:** User clicks mic -> records audio -> sent to Backend `/transcribe`.
2. **Transcription:** Backend forwards `.webm` to Groq API -> Groq returns English/Hindi text -> displayed in UI text box.
3. **Analysis Trigger:** User clicks "Analyze". UI hits `/analyze`.
4. **Cache Check:** Backend checks MongoDB for identical query. (Assume cache miss).
5. **Phase 1 CrewAI:** 
   - *Intake Agent* processes raw text.
   - *IPC Agent* runs RAG to find penal codes.
   - *Advisory Agent* merges it into JSON.
6. **Database Save:** Backend saves the JSON to MongoDB `cases_collection` and returns it to the UI.
7. **Advisory Render:** UI renders the Severity, Type, and recommended steps.
8. **Draft Generation Trigger:** User clicks "Generate Document".
9. **Phase 2 CrewAI & Templating:** UI hits `/draft`. Backend fetches case context, runs Drafting Agent, and injects output into `FIR_Template.docx`.
10. **Delivery:** The final text/PDF is passed to the frontend for download, and optionally emailed to a lawyer via `send_email_smtp()`.

---

### 11. Interview Q&A

**Q: Why use FastAPI for the backend instead of something like Node/Express?**
A: Since the core stack is heavily dependent on Python AI libraries (CrewAI, Langchain, PyTorch, FAISS), writing the backend in asynchronous Python via FastAPI was the most native, performant choice. It avoids messy inter-process communication between a Node server and Node clients attempting to wrap Python scripts.

**Q: How do you handle Gemini API rate limits or transient errors?**
A: We implemented an `execute_crew_with_retry` utility wrapper. If the LLM throws a 429 (Too Many Requests) or a 500 error, our system intercepts it, waits with exponential backoff, and tries again, preventing the user UI from breaking.

**Q: Why separate the system into Advisory and Drafting phases? Why not do it all at once?**
A: Two reasons: First, user experience. Waiting 60 seconds for an entire analysis + document is a bad UX. Providing immediate strategy advice in 15 seconds keeps the user engaged. Second, cost/consent. A user might realize their case is frivolous after reading the advice and choose not to generate an official document, saving compute costs and preventing spam records.

**Q: How does the system handle Indian language nuances?**
A: We utilize Google's Gemini 2.5 Flash Lite, which has excellent cross-lingual capabilities natively. Furthermore, our RAG database directly ingests `ipc_hindi.json`, meaning the system maps semantic meaning internally regardless of the language barrier.

**Q: What is the biggest limitation of this system currently?**
A: CrewAI agent coordination relies entirely on prompt engineering and LLM instruction-following. Occasionally, an agent might ignore its assigned JSON schema if the prompt is overloaded. In a pure production state, we would transition to structured outputs (Function Calling) natively enforced by the LLM API to guarantee 100% schema compliance.
