# NyayaGPT Application Flow

This document maps out the end-to-end logical flow of data through the NyayaGPT architecture—from the moment a user submits a query to the final document generation.

---

## 🏗️ High-Level System Flow Diagram

```mermaid
graph TD
    %% Client Tier
    Client[React/Tailwind Frontend]
    
    %% API Gateway Layer
    Gate_Audio[/transcribe Endpoint API]
    Gate_Analyze[/analyze Endpoint API]
    Gate_Draft[/draft Endpoint API]
    
    Client -- Audio Input --> Gate_Audio
    Client -- Text Input --> Gate_Analyze
    Client -- Generate FIR Button --> Gate_Draft

    %% Audio Flow
    Groq[Groq LPU API whisper-large-v3]
    Gate_Audio -- Streams webm/mp3 --> Groq
    Groq -- Returns text --> Client
    
    %% Cache & Persistence (Speed Layer)
    Norm[Query Normalizer Engine]
    L1[L1 In-Memory TTL Cache]
    L2[(MongoDB Persistent Cases Cache)]
    
    Gate_Analyze --> Norm
    Norm --> L1
    L1 -- Miss --> L2
    
    %% LLM Execution Core (Slow Layer)
    Crew[CrewAI Orchestrator Phase 1]
    L1 -- Hit --> Client
    L2 -- Hit --> Client
    L2 -- Miss --> Crew
    
    %% RAG System
    VecDB[(Pinecone / Chroma Vector DB)]
    
    subgraph Multi-Agent Advisory Crew
        A1[Intake Agent: Sanitizes data]
        A2[IPC Section Agent: Bridges semantic gap]
        A3[Advisory Agent: Reasons & formats JSON]
        
        A1 --> A2
        A2 -- Queries Vector Store --> VecDB
        VecDB -- Returns similar statutes --> A2
        A2 --> A3
    end
    
    Crew --> A1
    A3 -- Strict JSON Output --> DB_Save[(Save to MongoDB)]
    DB_Save --> Client

    %% Document Generation Flow
    Doc_Engine[python-docx Hydration Engine]
    Doc_Template[(FIR_Template.docx)]
    
    Gate_Draft -- Fetches JSON state --> L2
    Gate_Draft --> Doc_Engine
    Doc_Engine -- Modifies OOXML --> Doc_Template
    Doc_Template -- Generates formatted PDF/DOCX Document --> Client
```

---

## 🔄 Step-by-Step Execution Journey

### Step 1: User Input & Pre-Processing
1. **The User Interface:** The user opens the React SPA. They can either type their legal issue in plain text or click the microphone to speak (say, in Hindi).
2. **Audio Transcription:** If audio is used, the frontend posts a `.webm` file to the backend `/transcribe` endpoint. The backend pipes this to the **Groq API** using the `whisper-large-v3` model. Latency is ~800ms. The text is passed back to the chat box.

### Step 2: The Gateway & Caching Layer (Fast Path)
1. **Submission:** The user submits the text via the `/analyze` POST endpoint.
2. **Normalization:** The `normalize_query()` function strips all punctuation, special characters, and forces lowercase. 
3. **L1 Cache Check:** The backend checks the fast in-memory TTL dictionary. If found (meaning the same prompt was asked seconds ago), it returns instantly (0ms).
4. **L2 Cache Check:** If L1 fails, it queries the `cases_collection` in **MongoDB** asynchronously. If a previous user ran the exact same normalized query, it bypasses AI generation entirely and hallucinates the stored BSON response back to the user instantly.

### Step 3: Phase 1 LLM Execution - The Advisory Crew (Slow Path)
*If the cache is completely missed, the heavy AI orchestration begins.*
1. **Crew Initialization:** The `advisory_crew` is instantiated via CrewAI, utilizing `langchain-google-genai`.
2. **Task 1: Intake Sanitization:** The **Case Intake Agent** activates. It reads the emotional/colloquial text and parses it into a strict set of locations, timestamps, and core facts.
3. **Task 2: RAG Vector Search:** The **IPC Section Agent** activates. It takes the sanitized data and queries the **Pinecone/Chroma Vector Database**. Using Cosine Similarity, it finds the top 3-5 Indian Penal Code statutes that match the semantic embedding of the user's facts.
4. **Task 3: Synthesis & Formatting:** The **Advisory Agent** activates. It takes the context gathered by the IPC Agent and applies deductive reasoning. It emits a strictly formatted JSON payload with keys for `severity`, `case_type`, `ipc_sections`, and `recommended_action`.
5. **Fallback Safety:** The raw output is fed through strict regex parsers (`parse_advisory_text`) to strip rogue markdown or fix broken JSON schemas before passing to the frontend.

### Step 4: Storage & Advisory Response
1. **Database Commit:** The successfully parsed JSON, along with the normalized query and User ID (if authenticated), is committed to the MongoDB `cases_collection`.
2. **Client Render:** The frontend receives the JSON and paints the structured modern dashboard of the case severity and action plan.

### Step 5: Phase 2 Drafting Crew - Document Generation
1. **Trigger:** The user clicks "Generate FIR". The frontend makes an authenticated POST request to `/draft` containing the `case_id`.
2. **Data Assembly:** The backend retrieves the target case from MongoDB and maps the JSON values (`complainant_name`, `ipc_sections`, `legal_strategy`) to a dictionary map.
3. **Template Hydration:** `template_filler.py` loads `FIR_Template.docx`. It utilizes `python-docx` to scan paragraphs and tables, dynamically replacing `[Keys]` with the generated strings while strictly preserving the proprietary structural formatting (fonts, bolding, margins).
4. **Delivery:** The backend saves the generated `.docx` file absolute path in the `documents_collection` and streams it back to the React UI as a downloadable blob. 
