# Voice AI & IVR Testing – Hospital Appointment Booking Demo

A beginner-friendly, 100% free and locally runnable training application for **Voice AI & IVR Testing** students and trainers. It simulates a hospital appointment booking assistant (**CityCare Training Hospital**, fictional data only) alongside a complete QA testing dashboard backed by SQLite.

> **Disclaimer:** This is a **training simulation only**. It never books real hospital appointments, never contacts real support agents, and never connects to a real telephone network.

---

## 1. Technology Stack (No Paid Services)

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | React, Vite, TypeScript, Tailwind CSS | Responsive UI and testing dashboard |
| **Icons & Charts** | Lucide React, Recharts | Clean icons and QA execution charts |
| **Backend** | Node.js, Express.js, TypeScript | REST API, Gemini integration, file uploads |
| **AI Integration** | Google Gemini API (`@google/genai` free tier) | Conversational booking + context retention |
| **Speech-to-Text (STT)** | Browser Web Speech API (`SpeechRecognition`) | Captures spoken input (with text fallback) |
| **Text-to-Speech (TTS)** | Browser Web Speech API (`SpeechSynthesis`) | Reads AI responses aloud (with mute/repeat) |
| **DTMF Audio** | Browser Web Audio API | Generates realistic keypad tones for IVR demo |
| **Database** | SQLite (`better-sqlite3`) | Local persistent storage in `backend/data/` |

---

## 2. Prerequisites (Windows & VS Code)

1. **Node.js 20+** (tested on Node v22.9.0) — [https://nodejs.org/](https://nodejs.org/)
2. **Visual Studio Code** — [https://code.visualstudio.com/](https://code.visualstudio.com/)
3. **Google Chrome or Microsoft Edge** (recommended for Web Speech API microphone support)
4. *(Optional)* A free **Google Gemini API Key** from **Google AI Studio**: [https://aistudio.google.com/](https://aistudio.google.com/)
   - If you do not have a key (or hit free-tier quota limits), the app automatically falls back to **Demo Mode** so all training exercises continue to work.

---

## 3. Installation & Setup

Open the project folder in VS Code and open the integrated Terminal (`Ctrl + ~`):

```powershell
# 1. Install backend and frontend dependencies
npm run install:all
```

### Configure the Gemini API Key (Optional)
1. Copy `.env.example` to `backend/.env`:
   ```powershell
   Copy-Item .env.example backend\.env
   ```
2. Open `backend/.env` and replace `your_gemini_api_key_here` with your Google AI Studio key:
   ```env
   GEMINI_API_KEY=your_actual_free_tier_key
   GEMINI_MODEL=gemini-2.5-flash
   PORT=5000
   DATABASE_PATH=./data/hospital_voice_ai.db
   ```
3. **Security:** Never commit `backend/.env` or place API keys in `frontend/`.

---

## 4. Running & Stopping the Application

Run the backend and frontend in **two separate VS Code terminals**:

**Terminal 1 – Backend (Express + SQLite):**
```powershell
npm run dev:backend
```
The backend starts on `http://localhost:5000` and automatically initializes and seeds `backend/data/hospital_voice_ai.db` on first run.

**Terminal 2 – Frontend (React + Vite):**
```powershell
npm run dev:frontend
```
Open **`http://localhost:5173`** in Chrome or Edge.

**Stopping the Application:**
Press `Ctrl + C` in each terminal. Your SQLite database records are preserved across restarts.

---

## 5. Module Guide

1. **Dashboard:** View total scenarios, test cases, passed/failed/blocked counts, open defects, and execution success charts.
2. **Voice AI Assistant:** Speak using the microphone (or type manually), edit recognized transcripts, test the 10-step booking flow, test mid-conversation corrections (e.g., *"Actually, I want Neurology"*), hear TTS responses, and trigger Simulated Human Assistance on repeated failures.
3. **Conversations:** Browse saved sessions and reopen any previous conversation.
4. **Test Scenarios:** Create/edit/delete scenarios and run the **Multi-Turn Context Runner** to verify context retention.
5. **Test Cases:** Manage test cases with `Requirement ID → Scenario ID → Test Case ID → Defect ID` traceability and log execution results.
6. **Audio Testing:** Upload `.wav`/`.mp3` clips, test STT across 9 speech categories, and compare expected vs actual transcripts with word-match scoring.
7. **AI Evaluation:** Score AI responses on Correctness, Relevance, Intent, Context Retention, Consistency, Goal Completion, and Hallucination against an Expected Reference Answer.
8. **IVR Simulation:** Test a browser-based DTMF keypad (`1`, `2`, `3`, `0`, `9`, etc.), invalid keys, repeated keys, and no-input timeouts.
9. **Defect Management:** Log, update, retest, and close defects linked to test cases.
10. **Reports:** View execution summaries, export to **CSV**, or **Print Report**.
11. **Settings:** Check backend Gemini status, force Demo Mode, adjust STT/TTS settings, or reset sample training data.

---

## 6. Free-Tier & Known Limitations

- **Gemini Free Tier:** Subject to rate limits (RPM/TPM). If quota is exceeded (`429`), the backend reports the error clearly and falls back to Demo Mode.
- **Browser Speech Recognition:** `SpeechRecognition` is supported primarily in Chromium browsers (Chrome/Edge) and requires microphone permission. Results vary across browsers, microphones, and accents.
- **No Real Telephony:** IVR simulation uses browser audio/TTS and does not connect to PSTN/SIP networks.
