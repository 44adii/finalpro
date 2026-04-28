# ⚖️ NyayaGPT - AI Legal Assistant
## Complete Project Explanation — Concepts, Architecture & Code

---

> **Purpose of this document:** A deep-dive explanation of every concept, module, algorithm, and design decision in the NyayaGPT project. Written so that anyone — from a beginner to an interviewer at a top AI/ML company — can fully understand what was built and why.

---

## 📋 Table of Contents

1. [What is NyayaGPT?](#1-what-is-nyayagpt)
2. [The Problem We're Solving](#2-the-problem-were-solving)
3. [Why a Multi-Agent System?](#3-why-a-multi-agent-system)
4. [Project Architecture Overview](#4-project-architecture-overview)
5. [Module 1 — The AI Agents (`agents/` & `tasks/`)](#5-module-1--the-ai-agents-agents--tasks)
6. [Module 2 — The Backend Engine (`backend/`)](#6-module-2--the-backend-engine-backend)
7. [Module 3 — RAG & Vector Database (`utils/`)](#7-module-3--rag--vector-database-utils)
8. [Module 4 — The Frontend Dashboard (`frontend/`)](#8-module-4--the-frontend-dashboard-frontend)
9. [Data Flow — End to End](#9-data-flow--end-to-end)
10. [Key AI Concepts Explained](#10-key-ai-concepts-explained)

---

## 1. What is NyayaGPT?

**NyayaGPT** is a next-generation AI Legal Assistant designed to simplify legal access for everyone in India. It leverages **Google Gemini 2.5 Flash Lite** and a **CrewAI Multi-Agent System** to listen to legal problems in plain English or Hindi, classify them, identify relevant Indian Penal Code (IPC) sections, retrieve precedent cases, and automatically draft official legal documents like FIRs.

### Traditional Legal Workflow vs NyayaGPT

| Traditional Process | NyayaGPT Process |
|-----------------|-----------|
| Book expensive consultation | Free, instant access via phone/desktop |
| Describe problem manually | Speak naturally (Voice-First Interface) |
| Lawyer researches IPCs manually | AI agents instantly identify relevant sections |
| Slow manual drafting of FIRs | Automated document generation via AI |
| Siloed knowledge | Retrieval-Augmented Generation (RAG) |

---

## 2. The Problem We're Solving

Access to justice is fundamentally flawed for the average citizen:

1. **Intimidating Legal Jargon** — Most people do not know which IPC sections apply to their case.
2. **High Initial Costs** — Consulting a lawyer just to categorize a problem or draft a basic FIR is expensive.
3. **Language Barriers** — Legal resources are predominantly in complex English, but users often express trauma or incidents better in native languages (like Hindi).
4. **Unstructured Narration** — Users tell emotional, non-linear stories. The legal system requires structured, factual reports.

### What Our System Must Achieve

The system needs to take a chaotic, multilingual audio or text input and output a pristine, legally sound document, acting exactly as a paralegal and a senior lawyer would in progression.

---

## 3. Why a Multi-Agent System?

### Why not a single LLM prompt?

If you ask ChatGPT, "I was robbed, write an FIR", it gives a generic response. It hallucinates laws, makes up facts, and uses non-standard formats. A single prompt cannot simultaneously act as an empathetic listener, a meticulous researcher, and a precise drafter.

### Why CrewAI Works Here

We use **Agentic AI** via CrewAI. Instead of one massive prompt, we create specialized "Agents" with distinct roles, goals, and rules:

1. **Case Intake Agent**: Structures the raw, emotional story.
2. **Advisory Agent**: Determines if the case is Civil vs Criminal.
3. **IPC Section Agent**: Finds the exact penal codes.
4. **Legal Precedent Agent**: Researches historical Indian case law and precedents.
5. **Legal Drafter Agent**: Drafts the official document.
6. **Lawyer Notifier Agent**: Sends the draft to an actual lawyer.

These agents pass information sequentially. The output of the Intake Agent becomes the input for the Advisory Agent. This pipelining prevents hallucination and increases accuracy exponentially.

---

## 4. Project Architecture Overview

```text
my-pro-fast/
│
├── frontend/                    ← FACE: React/Vite UI
│   └── src/                     ← Tailwind, UI components
│
├── backend/                     ← ENGINE: FastAPI
│   ├── main.py                  ← Core API routes, logic, and Groq integration
│   ├── routers/                 ← Auth, Case, and Document modular routes
│   └── database.py              ← MongoDB connection via Motor
│
├── agents/                      ← BRAIN: AI Persona Definitions
│   ├── case_intake_agent.py     ← Empathy and structuring
│   ├── advisory_agent.py        ← Strategic law advisory
│   ├── ipc_section_agent.py     ← Penal code mapping
│   ├── legal_precedent_agent.py ← Historical case law researcher
│   ├── legal_drafter_agent.py   ← FIR/Document generation
│   └── lawyer_notifier_agent.py ← Email outreach
│
├── tasks/                       ← WORK: The jobs given to agents
│   └── (Corresponding task files for each agent)
│
├── utils/                       ← TOOLS
│   ├── template_filler.py       ← .docx automated templating
│   ├── email_tool.py            ← SMTP integration
│   ├── maps_helper.py           ← Google Maps API & Haversine calculations
│   └── retry_handler.py         ← Fault tolerance for CrewAI
│
├── crew.py                      ← ORCHESTRATOR: Defines Crews (Advisory & Drafting)
├── app.py                       ← LEGACY/Alternative Streamlit prototype
└── ipc.json                     ← The Vector DB source knowledge
```

---

## 5. Module 1 — The AI Agents (`agents/` & `tasks/`)

### Defining the Crews (`crew.py`)

To optimize latency, we split the workflow into two separate Crews:

**1. Advisory Phase Crew:**
Runs immediately when the user clicks "Analyze".
- **Agents:** Intake Agent + Advisory Agent
- **Output:** A structured JSON containing the case severity, type, and immediate step guidance.

**2. Drafting Phase Crew:**
Runs only when the user explicitly requests a document to save tokens and time.
- **Agents:** IPC Section Agent, Legal Precedent Agent, Legal Drafter Agent, Lawyer Notifier Agent.
- **Output:** A finalized legal application (like an FIR) fortified with historical case precedents.

### The Agent Design Pattern

Using CrewAI, each agent is defined with a specific prompt engineering framework:

```python
advisory_agent = Agent(
    role='Senior Legal Advisor',
    goal='Determine if the case is civil or criminal and suggest immediate next steps.',
    backstory='You are a veteran Indian attorney. You evaluate raw facts without emotion to build a winning strategy.',
    verbose=True
)
```

By constraining the agent's identity, the LLM stops being a "helpful AI chatbot" and becomes a focused professional tool.

---

## 6. Module 2 — The Backend Engine (`backend/`)

### FastAPI (`backend/main.py`)

We use FastAPI for its blazing fast performance and native async support.

#### High-Performance Transcription
The system supports voice input. Originally, we used local `faster-whisper`. However, due to CTranslate2 deadlocks on Windows CPU, we migrated to the **Groq API**:
```python
@app.post("/transcribe")
async def transcribe_audio():
    # Stream audio to Groq's whisper-large-v3 for near-instant 
    # multilingual transcription (Hindi & English).
```
**Why Groq?** Groq uses specialized LPUs (Language Processing Units) that run models like Whisper at unprecedented speeds, bypassing local hardware limitations.

#### Caching and Database Bypass
LLM calls are expensive and slow. To maximize speed:
1. **MongoDB Lookup**: If the exact normalized query was searched before, fetch the stored analysis instantly.
2. **In-Memory TTL Cache**: Temporary session caching ensures sudden reloads do not trigger identical LLM API calls.

```python
existing_case = await cases_collection.find_one({"normalized_query": normalize_query(user_input)})
if existing_case:
    return { "advisory_json": existing_case, "source": "database" }
```

#### Template Driven Document Generation
Instead of asking the LLM to format a messy text file, the AI generates the *content*, and we use standard `.docx` templating (`backend/template_filler.py`) to map that content into perfectly aligned, valid Indian official formats.

---

## 7. Module 3 — RAG & Vector Database (`utils/`)

### Why RAG?
Language models hallucinate. They invent fake IPC sections.
Retrieval-Augmented Generation (RAG) fixes this by turning the system into an "Open Book Exam".

1. We scraped the entire Indian Penal Code into `ipc.json` and `ipc_hindi.json`.
2. Scripts like `multilingual_vectordb_builder.py` take this text, break it down, calculate dense vector embeddings, and store them in **ChromaDB / FAISS**.
3. When the user says "My cycle was stolen", the system searches the VectorDB mathematically for phrases close to "stolen property".
4. It pulls `Section 378 (Theft)` and gives that hard evidence to the LLM agent.

*Note: In the current architecture schema, some of the RAG features are optimized to run through the `ipc_section_agent` ensuring robust legal grounding.*

---

## 8. Module 4 — The Frontend Dashboard (`frontend/`)

Built with **React & Vite**:
- **Dual-Mode Login**: Phone Number authentication (making it accessible to non-email users) and Email login.
- **State Management**: Beautiful, progressing UI states (Intake -> Analyzing -> Document Generation).
- **Client-Side PDF Generation**: Uses `jsPDF` to grab the final generated `.docx` logic text and convert it instantly into a downloadable PDF format for users to print and take to the Police Station.
- **Location-Based Police Station Finder**: Integrates Google Maps API (with Haversine distance calculations and smart TTL caching in the backend via `utils/maps_helper.py`) to auto-detect the user's location, list the 5 nearest police stations, show real-time "open" status, and provide direct navigation links.
- **Responsive Design**: TailwindCSS ensures it works flawlessly on mobile devices, which is how 90% of Indian users access the internet.

---

## 9. Data Flow — End to End

```text
User speaks Hindi into Microphone
          ↓
Frontend sends temporary audio file to POST /transcribe
          ↓
FastAPI sends to Groq Whisper-V3 → Returns English/Hindi Text
          ↓
User clicks "Analyze" → POST /analyze
          ↓
Backend normalizes text. Not in DB? → Triggers Advisory Crew (CrewAI)
          ↓
Intake Agent parses facts → Advisory Agent builds JSON Strategy
          ↓
Frontend renders Severity, Case Type, and Strategy Cards
          ↓
User clicks "Generate Document" → POST /draft
          ↓
Drafting Crew is triggered. IPC Agent finds laws.
Legal Precedent Agent finds case history.
Drafter Agent maps to FIR template.
          ↓
Backend populates Word Document, inserts to MongoDB, returns Text
          ↓
Frontend displays Document, User downloads as PDF.
          ↓
User clicks "Find Police Station" → Auto-detects location → Fetches nearest stations via Maps API and directs user.
```

---

## 10. Key AI Concepts Explained

### 1. Zero-Shot Classification (via LLMs)
Our Advisory Agent looks at a case it has never been trained on and properly categorizes it as "Civil - Property Dispute" vs "Criminal - Assault".

### 2. Multi-Agent Orchestration
Different LLM calls sharing memory. If the Advisory Agent determines a case is Civil, the Drafter Agent automatically knows *not* to draft a Police FIR, but instead a "Legal Notice to Settle". They pass context objects through CrewAI.

### 3. Latency Optimization Strategy
Instead of waiting 30 seconds for a massive LLM to do everything, we:
- Split crews.
- Cache heavily.
- Use Groq for instant ASR.
- Rely on fast Flash Lite models coupled with strict system prompting.
