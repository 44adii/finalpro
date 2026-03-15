# ⚖️ NyayaGPT - AI Legal Assistant

**NyayaGPT** is a next-generation AI Legal Assistant designed to simplify legal access for everyone. It uses a **CrewAI Multi-Agent System** and advanced performance caching to provide instant legal analysis and document drafting.

---

## ⚡ Performance Hallmarks
We have optimized the system to be production-ready and ultra-fast, moving away from slow, generic chatbot responses.

### 1. Case Reuse & LLM Bypass (Sub-100ms Response)
We implemented a **Query Normalization** system. When a user submits a query, the system:
- Standardizes the text (case-folding, punctuation removal).
- Checks the MongoDB history for an identical verified analysis.
- If found, it bypasses the LLM entirely, serving the result in **less than 100ms**.

### 2. Deterministic Drafting (20x Speed Increase)
Drafting a legal document previously took 15–25 seconds due to redundant LLM calls. We refactored this into a deterministic pipeline:
- **Efficiency**: The system uses the precise data extracted during the *Analysis phase* to fill official `.docx` templates.
- **Result**: Generation completion dropped from ~20s to **under 1 second**.

### 3. Persistent Retrieval
Every generated document is permanently saved and linked to the user's case history. This means:
- No redundant generations (saves tokens/cost).
- Instant "View Draft" capability for all historical cases.

---

## 🚀 Key Features

*   **🎙️ Voice-First Interface**: speak your problem fluently. Uses **Faster-Whisper** for high-accuracy local transcription.
*   **🤖 Multi-Agent AI Workflow**: Specialized agents (`CrewAI`) handle intake, advisory, and drafting roles to minimize hallucinations.
*   **📄 Professional templates**: Generates official formatted letters (FIRs, Complaints) rather than conversational text.
*   **📚 RAG Integration**: Powered by semantic search for accurate IPC section identification and case law retrieval.

---

## 🛠️ Tech Stack

*   **Frontend**: React, Vite, TailwindCSS, Lucide Icons.
*   **Backend**: FastAPI, Python 3.12 (Asynchronous pipeline).
*   **AI Core**: CrewAI (Orchestration), Google Gemini 2.5 Flash / Groq (LLMs).
*   **Database**: MongoDB (Case history & persistence), ChromaDB (Vector search).

---

## 📦 Getting Started

### 1. Installation
```bash
git clone https://github.com/44adii/myprowork.git
cd myprowork/my-pro-fast
```

### 2. Environment Setup
Create a `.env` in `backend/` with:
```env
GOOGLE_API_KEY=your_key
MONGO_URI=mongodb://localhost:27017
```

### 3. Launch
- **Backend**: `python main.py` (runs on :8001)
- **Frontend**: `npm run dev` (runs on :5173)

---

## 🛡️ License
MIT License. Optimized for legal innovation and accessibility.
