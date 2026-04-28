# NyayaGPT: System Architecture & Technical Deep Dive

**Target Audience:** Senior Software Engineers, Cloud Architects, and AI/ML Practitioners.
**System Nature:** Distributed, Multi-Agent, AI-Driven Legal Advisory and Document Drafting Platform.

---

## 1. Executive Technical Summary

NyayaGPT is a sophisticated composite AI application utilizing **CrewAI** for multi-agent workflows bounded by a **FastAPI** asynchronous server. It solves the non-deterministic nature of generic Large Language Models (LLMs) in high-stakes legal domains by implementing a strict **Retrieval-Augmented Generation (RAG)** pipeline backed by vector similarity search. The application converts noisy, multilingual, and unstructured user narratives (via text or audio) into deterministic statutory formats, including Indian Penal Code (IPC) citations, legal roadmaps, and formatted First Information Reports (FIRs).

## 2. Global Architecture Topology

The application follows a decoupled client-server model with a heavy edge-processing layer.

```text
my-pro-fast/
├── backend/               ← High-concurrency ASGI Server
│   ├── main.py            ← Fast API Entrypoint / Core Route Handlers
│   ├── routers/           ← Modularized REST API logic 
│   │   ├── auth_routes.py ← JWT Authentication / Bcrypt Hashing
│   │   ├── case_routes.py ← AI Case Generation Endpoints
│   │   ├── maps.py        ← Google Maps Geolocation Integration
│   │   ├── translation.py ← Multilingual Legal Translation APIs
│   │   └── witness_statements.py ← Sub-entity management
│   ├── models.py          ← Pydantic Schemas / Data Validation
│   ├── database.py        ← Async MongoDB Driver (Motor)
│   └── cache_manager.py   ← In-memory TTL/LRU query hashing
│
├── crew.py                ← LLM Orchestration Control Plane
├── agents/                ← Agentic Persona definitions (LLM bindings)
├── tasks/                 ← Discrete Objective parameters for Agents
├── frontend/              ← React SPA (Vite / Tailwind / Context API)
└── ipc_vectordb_builder.py ← Embedding Generation & Vector DB Ingestion Pipeline
```

---

## 3. The Backend Engine: FastAPI & AsyncIO

The system backbone revolves around non-blocking event loops capable of handling heavy ML workloads asynchronously. 

### 3.1. Routing & Concurrency
- Python’s `asyncio` handles traditional I/O (Database reads/writes).
- Network-bound ML operations (CrewAI network calls) are heavily threaded using `asyncio.to_thread()` to prevent main event-loop starvation. This is critical because `CrewAI` execution pathways are synchronous under the hood.

### 3.2. Caching Strategy (L1 & L2)
To drastically drop Big-O latency and eliminate redundant LLM API egress costs, a two-tiered caching layer is established:
1. **Query Normalization:** Inputs undergo a strict normalizer (`re.sub` for punctuation stripping, lowercase conversion) to group semantically identical queries.
2. **L1 In-Memory TTL (Dict-based):** `cache_manager.py` holds temporary, fast access buffers for repeated rapid queries. (Latency: < 5ms).
3. **L2 Persistent State (MongoDB):** Over `database.py`, `cases_collection.find_one({"normalized_query": q})` bypasses the entire CrewAI pipeline if the analysis was previously done, instantly returning the structured BSON to the client.

### 3.3. Audio Processing Subsystem (`/transcribe`)
- Moving away from local CTranslate2 `faster-whisper` local bounds (which cause thread-locking on Windows OS configurations), the system implements an offloaded pipeline utilizing the **Groq API**.
- File buffers (`.webm`, `.mp3`) are written temporarily to disk and piped to Groq's high-speed inference LPU using `whisper-large-v3`, collapsing transcription latency from 8 seconds to under 800 milliseconds.

---

## 4. Multi-Agent Orchestration Layer (CrewAI)

NyayaGPT splits the logic burden into discrete autonomous agents, maintaining context limits and reducing hallucination via segmented tasks.

### 4.1. Phase 1: Advisory Crew (Data Structuring)
This crew triggers synchronously on `/analyze` and sequentially processes data:
1. **Case Intake Agent (`case_intake_agent.py`):** Acts as the normalization/sanitization layer. It takes raw text, isolates temporal, spatial, and entity nodes, stripping emotional noise.
2. **IPC Section Agent (`ipc_section_agent.py`):** The RAG Bridge. It takes the sanitized schema and maps facts to statutes by interfacing with the Vector Database.
3. **Advisory Agent (`advisory_agent.py`):** The Reasoning Engine. Ingests facts and IPC context, running deductive reasoning to produce strict JSON schematics corresponding to severity, legal action, and procedural advice. 

### 4.2. Phase 2: Drafting Crew (Document Generation)
This is an event-triggered flow (via `/draft`), detached from the primary advisory pipeline to save tokens.
1. **Lawyer Notifier Agent (`lawyer_notifier_agent.py`):** Prepares summaries of the system's generated output for human-in-the-loop (lawyer) consumption.
2. **Legal Drafter Agent (`legal_drafter_agent.py`):** Applies few-shot prompt templates to formulate grammatically pristine, legally sound prose (e.g., incident descriptions).

*Note: The `legal_precedent_agent.py` is architected but currently disabled in `crew.py` to optimize token overhead and prioritize latency.*

---

## 5. RAG Pipeline & Vector Memory Infrastructure

Generative LLMs suffer from parametric memory staleness. NyayaGPT bridges this with a **Non-parametric Vector DB** injection technique.

- **Data Chunking:** Raw IPC datasets (PDF/JSON) are token-chunked (approx 500-token batches with 50-token semantic overlap using `langchain_community` chunkers).
- **Embedding Spaces:** Text chunks are transformed into floating point arrays (embeddings) via local or cloud models (`sentence-transformers` or `langchain-huggingface`).
- **Pinecone / Chroma DB Integration:** Embeddings are written to high-dimensional space. The agent performs `Cosine Similarity` matching, finding the "Nearest Neighbors" (Top K=3-5 results) to the user's vector representation.
- **Hard-RAG Injection:** The context string is forced into the LLM context barrier, bounding its response purely to ground-truth Indian legislative texts.

---

## 6. Document Object Model (DOM) Manipulator Engine

Rather than relying on LLMs to generate unstable syntax (like raw Markdown or HTML), the final FIR generation engine utilizes deterministic OOXML parsing.

- **Variable Map:** The `DraftRequest` Pydantic model parses the AI-generated JSON into a variable map (`complainant_name`, `ipc_sections`, `incident_description`).
- **Hydration (`template_filler.py`):** The `python-docx` parser scans the underlying XML of a pre-formatted `.docx` template. Regex engines locate `[Placeholder]` keys and hydrate them with exact strings. This preserves critical Office formatting (indents, alignments, proprietary tables) that would otherwise be destroyed by raw text replacement.

---

## 7. Peripheral Technical Subsystems

1. **Google Maps Router (`maps.py`):** Interfaces with `googlemaps` Python client to resolve dynamic geo-locational data relative to the incident, fetching nearest police jurisdictions based on user coordinates.
2. **Translation Bridge (`translation.py`):** Utilizes Langchain-driven translation agents to handle high-fidelity legal colloquialisms that standard translation APIs (like Google Translate) often skew.
3. **Witness Statement Router (`witness_statements.py`):** A sub-entity API for managing relationships between core `case_ids` and array-based localized witness testimonies, mapping to distinct MongoDB collections.
4. **Resiliency Wrappers (`utils/retry_handler.py`):** Given inherent API instability, agent executions are wrapped in `tenacity` exponential backoff strategies to handle HTTP `429 Too Many Requests` or `503 Service Unavailable`.

---

## 8. Telemetry and graceful Degradation

The system utilizes heavy regex parsing (`parse_advisory_text`) to enforce the structure of loosely-coupled LLM outputs. 
- If an agent generates markdown blocks (````json ... ````), the parser strips them.
- If an agent hallucinates raw string instead of an object, a degradation fallback parses specific key-value anchors (e.g., `Severity: *(.*)`) to ensure the frontend receives stable components without triggering a 500 Internal Server Error cascade.
