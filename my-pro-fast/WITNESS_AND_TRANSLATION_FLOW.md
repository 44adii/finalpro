# NyayaGPT Subsystem Flows: Witness Management & Legal Translation

This document provides a technical deep dive into two critical subsystems within NyayaGPT: the **Witness Management Zone** and the **Multilingual Legal Translator**.

---

## 1. Witness Management Zone Flow

The Witness subsystem (`backend/routers/witness_statements.py`) handles the lifecycle of third-party testimonies. It is designed to securely capture, verify, and notarize witness accounts asynchronously without requiring the witness to create an account on NyayaGPT.

### The Data Lifecycle

1. **Add Witness & Send Link (`POST /api/witness/add`)**
   - **Trigger:** The primary user (complainant/lawyer) adds a witness to a specific `case_id` via the dashboard.
   - **Action:** Generates a secure, expiring UUID token (valid for 7 days). Inserts a document into the `witness_statements_collection` with `status: "link_sent"`.
   - **Background Process:** Uses `MessagingService` to send an SMS/WhatsApp message to the witness containing a unique magic link (e.g., `http://localhost:5173/witness/{token}`).

2. **Statement Capture (`POST /api/witness/submit-statement`)**
   - **Trigger:** The witness clicks the magic link, opens the form, types/records their statement, and clicks submit.
   - **Action:** Validates the token and checks for expiration. Records the statement text (or `video_url`) and a timestamped consent flag. 
   - **Security:** Invalidates the token (`secure_token: None`) immediately after use to prevent replay attacks, and updates status to `"submitted"`.

3. **AI Statement Verification (`POST /api/witness/verify-statement/{witness_id}`)**
   - **Trigger:** The primary user requests verification of the submitted statement.
   - **Action:** Invokes the `statement_verifier_agent` (CrewAI agent). 
   - **Logic:** The agent mathematically compares the witness's statement against the original complainant's FIR text (`user_query`). It looks for contradictions or corroborations. 
   - **Outcome:** Updates the status to `"verified"` (if corroborating) or `"needs_clarification"`.

4. **E-Notarization (`POST /api/witness/request-notarization/{witness_id}`)**
   - **Trigger:** User initiates notarization on a verified statement.
   - **Action:** Calls `NotaryService` to simulate an e-signature/digital certificate, locking the statement's hash. Status becomes `"notarized"`.

5. **Annexure Generation (`POST /api/witness/generate-annexure/{case_id}`)**
   - **Trigger:** Final step in the FIR generation process.
   - **Action:** Fetches all `"notarized"` statements for the case. `AnnexureGenerator` compiles them into a single, formatted legal Annexure document, returning a downloadable `document_url`.

---

## 2. Legal Translation & Enhancer Flow

The Translation subsystem (`backend/routers/translation.py`) ensures language barriers do not impede legal access. It does more than direct translation; it focuses on **preserving semantic legal terminology** and **enhancing casual speech** into formal legalese.

### The Data Lifecycle

1. **Formal Document Translation (`POST /api/translate/document`)**
   - **Trigger:** User uploads a legal document in a regional language to be translated to English (or vice-versa).
   - **Action:** Uses the `LegalTranslator` utility to process the text. Crucially, this utility extracts and maintains specific IPC/judicial terms (`preserved_terms`) so they aren't lost in translation.
   - **Certification Option:** If `certification_required` is true, it passes the original text, translated text, and metadata to `CertifiedTranslationPDF`, which generates a certified PDF with a unique `translation_id`.
   - **Outcome:** Stores the translation in `translations_collection` and returns the translation, confidence score, and PDF URL.

2. **Realtime Casual-to-Legal Enhancer (`POST /api/translate/realtime`)**
   - **Trigger:** Used when a user is speaking naturally (e.g., voice input) in a regional language.
   - **Action 1 (Translation):** Translates the casual regional language into plain English.
   - **Action 2 (Enhancement):** Pipes the plain English into the `language_enhancer_agent` (CrewAI Agent). This agent rewrites the casual statement into formal "Legalese" suitable for a court or FIR.
   - **Outcome:** Returns a highly professional, translated text block with `legal_terms_enhanced: True`.

3. **Terminology Verification (`POST /api/translate/verify-terminology`)**
   - **Trigger:** The frontend UI requests validation to ensure translated legal terms are accurate.
   - **Action:** Cross-references translated terms against a standardized legal dictionary to output a confidence score and confirm `is_correct`. (Currently a mocked stub designed for future integration with a specialized legal terminology DB).

---

## Summary of Integration

Both subsystems interact deeply with the core Agent architecture:
- **Witness Zone** relies on the `statement_verifier_agent` to prevent false testimonies from polluting a case.
- **Translator Zone** relies on the `language_enhancer_agent` to bridge the gap between layman explanations and official statutory language.
