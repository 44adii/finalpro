# NyayaGPT: Technical Architecture & Systems Engineering Deep Dive

**Purpose of this document:** A comprehensive systems-level engineering and architectural deep dive into NyayaGPT. This document is tailored for Staff/Principal Software Engineers, Machine Learning Engineers, and Systems Architects, detailing the algorithmic choices, data structures, and systemic design patterns of the platform.

---

### Table of Contents
1. Core Problem & System Requirements
2. System Architecture & Topology  
3. LLM Orchestration Layer (CrewAI & Agents)
4. RAG Pipeline & Vector Search Mechanics
5. Backend Infrastructure (FastAPI & Async IO)
6. State Management & Persistent Caching
7. Template Engine & Document Generation
8. Telemetry, Resilience & Error Handling

---

### 1. Core Problem & System Requirements

NyayaGPT solves a high-stakes Natural Language Processing (NLP) translation problem: mapping unstructured, high-variance natural language (emotionally charged, colloquial, potentially multilingual speech) to deterministically structured, low-variance statutory language (Indian Penal Code and legal notices).

**Critical Technical Constraints:**
- **Latency / Throughput:** End-to-end transcription, classification, and retrieval must be bounded (< 15 seconds) to prevent client-side timeouts.
- **Hallucination Intolerance:** Strictly bounded to 0% for penal code citations. Any generated logic must be definitively mapped to ground-truth statutes via Hard-RAG. 
- **Concurrency:** The system must handle non-blocking asynchronous requests for heavy ML workloads (Whisper transcription, CrewAI multi-agent cycles).

---

### 2. System Architecture & Topology

```text
my-pro-fast/
├── backend/               ← FastAPI Server (ASGI)
│   ├── main.py            ← Entrypoint / Async Route Handlers (/analyze, /draft, /transcribe)
│   ├── auth.py            ← JWT-based Authentication Middleware
│   ├── database.py        ← MongoDB Async Driver (Motor) integration
│   └── template_filler.py ← Python-Docx DOM manipulator for hydrating templates
│
├── frontend/              ← React + Vite SPA
│   ├── src/               ← Component Tree, Context API state management
│
├── crew.py                ← LLM Orchestration (Crew definitions & task assignments)
├── agents/                ← Agent class initializations (System Prompts, LLM binding)
├── tasks/                 ← Task execution logic (Expected Output Schema definitions)
└── ipc_vectordb_builder.py ← Embedding generation and ChromaDB/FAISS vector ingestion pipeline
```

---

### 3. LLM Orchestration Layer (CrewAI & Agents)

Using a single zero-shot or few-shot prompt for the entire pipeline exceeds the effective attention span of smaller edge-optimized models (like Gemini 2.5 Flash Lite) and drastically increases the risk of context degradation. We employ a **Sequential Multi-Agent Orchestration Workflow** using CrewAI.

**Phase 1: Advisory Crew (Data Structuring & Classification)**
This pipeline operates sequentially, passing internal `TaskOutput` objects down the chain.
1. **Intake Agent (Data Sanitization):** Extracts temporal, spatial, and entity nodes from the raw string. Normalizes the text representation.
2. **IPC Agent (Vector Search Interactor):** Acts as the semantic bridge. It takes the sanitized input and interfaces with the internal RAG tool, querying the Vector DB to map facts to statutes.
3. **Advisory Agent (Reasoning Engine):** Uses the extracted facts + retrieved context to execute deductive reasoning. It is prompt-engineered to output a strict JSON schema via markdown boundary enforcement (e.g., `{"severity": "High", "case_type": "Criminal", "ipc_sections": [...] }`).

**Phase 2: Drafting Crew (Generative Templating)**
Triggered asynchronously only upon explicit user request. It ingests the JSON state emitted from Phase 1 and utilizes few-shot examples of legal prose to generate dynamic, grammatically correct text blocks (like the `incident_description` and `complaint_summary`). 

---

### 4. RAG Pipeline & Vector Search Mechanics

Standard LLMs suffer from parametric memory staleness and hallucination when dealing with hyper-local jurisdictions. We offload legal knowledge to a **Non-parametric Memory Store** (Vector Database).

- **Data Ingestion:** Raw IPC JSON/PDFs are chunked dynamically (Targeting ~500 tokens per chunk with an overlap of ~50 tokens to preserve semantic boundaries between legal sections).
- **Embedding Generation:** Text chunks are transformed into dense embeddings via high-dimensional embedding models.
- **Search Metric:** The database uses **Cosine Similarity** to retrieve the Top-K (K=3 to 5) nearest neighbors in the high-dimensional latent space when querying the user's factual summary.
- **Context Injection (Hard-RAG):** The retrieved contexts are injected directly into the IPC Agent's system cache (`context=[...]`). This establishes a hard boundary parameter, forcing the LLM to execute abstractive summarization *only* on the provided context rather than relying on its intrinsic, potentially hallucinated weights.

---

### 5. Backend Infrastructure (FastAPI & Async IO)

Built on **FastAPI** (combining Starlette + Pydantic) to heavily leverage Python's `asyncio` event loop.

- **Non-blocking ML Workloads:** Audio transcription and CrewAI network executions are heavily CPU and Network-bound. We utilize `asyncio.to_thread()` or `ThreadPoolExecutor` to offload synchronous blocking library calls (like calls to the CrewAI execution engine) to separate threads. This prevents main event-loop starvation and allows high concurrency.
- **Transcription Service (`/transcribe`):** Replaced local `faster-whisper` instances with Groq's high-speed LPU inference API for `whisper-large-v3`. This prevents local CTranslate2 thread-locking issues on Windows and drops speech-to-text latency from ~8 seconds to < 800ms.
- **Strict Data Validation:** Pydantic models (`AnalyzeRequest`, `DraftRequest`) enforce strict schema validation on incoming JSON payloads, automatically emitting 422 Unprocessable Entity errors for malformed requests.

---

### 6. State Management & Persistent Caching

To minimize LLM inference (API egress) costs and reduce latency by 95% on repeated queries, we layer our caching architecture:

1. **Query Normalization:** The `normalize_query(text)` function sanitizes inputs by stripping punctuation, removing extra whitespaces, and normalizing case. This increases cache-hit probability.
2. **In-Memory TTL Cache (`cache_manager.py`):** L1 Cache. A fast LRU/TTL dictionary storing recent query hashes. Cache-hit latency is virtually 0ms.
3. **MongoDB Persistent Store (`database.py`):** L2 Cache / Long-term Storage. Driven by the `motor` asynchronous MongoDB driver. The system queries `cases_collection.find_one({"normalized_query": normalized_input})`. On a match, we bypass the AI invocation sequence entirely and reconstitute the JSON application state directly from the BSON document.

---

### 7. Template Engine & Document Generation

The final output is a rigorously formatted `.docx` file. Relying on an LLM to generate raw markdown or LaTeX is syntactically unstable. Instead, we use deterministic DOM manipulation.

- **Variable Injection:** The backend extracts the LLM's verified JSON outputs (e.g., `complainant_name`, `ipc_sections`) and maps them to placeholder variables.
- **Data Hydration (`template_filler.py`):** Using the `python-docx` XML parser, paragraphs and runs within the pre-formatted `FIR_Template.docx` are recursively scanned. Regular expressions swap the placeholder keys with the hydrated text strings, thereby preserving the exact underlying Office Open XML (OOXML) formatting (bolding, indentation, font sizes).

---

### 8. Telemetry, Resilience & Error Handling

- **Transient Network Failures & Jitter:** Implementing exponential backoff logic via `execute_crew_with_retry()`. If the Gemini API returns a `429 Too Many Requests` or `503 Service Unavailable`, the wrapper catches the exception, sleeps for `2^retry_count` seconds, and retries the execution block.
- **Graceful Fallback Parsers:** LLMs sporadically fail to adhere to JSON schemas, injecting extraneous markdown wrappers (````json````) or trailing commas. The `parse_advisory_text()` routine employs aggressive Regex parsing to strip markdown blocks and safely parse the JSON. 
- **Fatal Degradation Routine:** In the event that `json.loads()` throws a fatal `JSONDecodeError`, a secondary Regex parsing pipeline attempts to extract specific key-value pairs (e.g., `Severity: *(.*)`) directly from the raw string. This guarantees graceful degradation rather than bubbling up a 500 Internal Server Error to the client.
