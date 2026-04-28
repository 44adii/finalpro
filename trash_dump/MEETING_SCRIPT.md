# NyayaGPT Project Presentation Script

Use this script as a guide to present the implementation details of the NyayaGPT project during your meeting. It is structured to walk the audience through the purpose, architecture, core features, and a technical deep dive.

---

## 1. Introduction & Vision (1-2 minutes)
**What to say:**
> "Hello everyone. Today I'd like to present **NyayaGPT**, our Personal AI Legal Assistant. The goal of this project is to democratize legal information by providing quick, strategic, and accurate legal guidance to everyday users. Whether they have a civil dispute or a criminal complaint, NyayaGPT helps them understand their situation, identifies relevant IPC sections, and drafts formal legal documents."

---

## 2. High-Level Architecture (2 minutes)
**What to say:**
> "Let's talk about how the system is put together. We've built this using a modern, decoupled architecture:
> *   **Frontend:** Built with React and styled using Tailwind CSS for a dark, premium, responsive UI. It handles state management, audio recording, and rendering structured Markdown.
> *   **Backend:** Powered by Python and FastAPI. It serves as the bridge between the user interface and our AI 'brain'.
> *   **AI Orchestration:** We are using **CrewAI** to orchestrate multiple specialized AI agents under the hood. 
> *   **Voice Processing:** We've integrated the `faster-whisper` model locally to handle audio transcriptions in both English and Hindi."

---

## 3. Product Walkthrough / Live Demo (3-4 minutes)
*(Keep the application running locally in the background. Share your screen and demonstrate the flow.)*

**Step A: User Input & Voice Integration**
**What to say:**
> "First, the user arrives at the dashboard. They can type their legal issue or use the Voice Input feature. 
> *[Demonstrate voice input or type a sample like "My neighbor is playing loud music and threatening me."]*
> When we use voice, the audio is sent to the FastAPI backend, where our local Whisper model converts it to text, even handling Hinglish beautifully."

**Step B: The Advisory Stage**
**What to say:**
> "Once the user clicks 'Analyze', the backend triggers our **Advisory Crew**. 
> *[Show the processed results on screen]* 
> Notice how the UI isn't just a wall of text. We recently implemented a robust parsing system in React. It takes the AI's response and dynamically structures it into clean UI components:
> *   Visual badges for **Severity**, **Type**, and **Action**.
> *   A step-by-step checklist.
> *   Relevant IPC sections dynamically listed.
> *   And an expanding 'Explain More' section for detailed reasoning."

**Step C: Document Drafting**
**What to say:**
> "If the user is satisfied, they can click 'Generate Document'. 
> *[Click the button]*
> This triggers our **Drafting Crew**, which takes the context and compiles a formal legal draft (like an FIR or Legal Notice). The user can view it, download it as a PDF, or even email it directly to a lawyer from the UI."

---

## 4. Technical Deep Dive: The AI Agents (3 minutes)
**What to say:**
> "The brain of NyayaGPT is built around **CrewAI**. Instead of using one giant prompt, we break down the legal analysis into specialized roles:
> 1.  **Case Intake Agent:** Summarizes the raw user input into a concise factual summary.
> 2.  **Advisory Agent:** Analyases the legal strategy (Severity, Type, Recommended Action).
> 3.  **IPC Section Agent / Precedent Agent:** Pinpoints the exact laws broken.
> 4.  **Legal Drafter Agent:** Compiles everything into a professional legal format.
> 
> Because they pass information to each other sequentially, the final output is much more accurate and legally sound than standard ChatGPT."

---

## 5. Recent Wins & Challenges Overcome (1-2 minutes)
**What to say:**
> "Recently, we solved a major UI/UX challenge. Initially, the backend returned raw text paragraphs which were hard to read. We updated the AI prompts to output a strict layout, and we built a custom React parser using Regex to extract fields like 'Severity' and 'Steps'. This allowed us to build the beautiful, interactive dashboard you see now, with badges and collapsible sections, without breaking the underlying API."

---

## 6. Future Scope & Conclusion (1 minute)
**What to say:**
> "Moving forward, we plan to refine the underlying Vector Database for precedent matching and expand the multilingual support. Thank you for your time. I'd be happy to answer any questions about the architecture, the React frontend, or the FastAPI/CrewAI implementation."

---
*Tip: Keep the `frontend` (`npm run dev`) and `backend` (`python backend/main.py`) running so you can demonstrate the app smoothly if they ask for it.*
