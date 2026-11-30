# BolSaathi (बोलसाथी) — Voice-First Munshi & Order Ledger

**BolSaathi** is a voice-first digital ledger, billing assistant, and customer order tracker built for Indian kirana stores, tailors, clinics, and local service businesses. Owners can speak or type orders naturally in **Marathi, Hindi, Hinglish, or English**, review a spoken Marathi/localized confirmation before saving, track **advance payments and delivery dates** (with overdue alerts in red), print or download **PDF receipts & Excel workbooks**, and persist every record in **SQLite**.

---

## Who It Is For (5 Supported Business Sectors)
- **Kirana & General Stores** (`kirana`) tracking daily cash/UPI bills and customer *Udhaar* (credit).
- **Tailors & Boutiques** (`tailor`) capturing stitching orders with **advance payments** and **delivery dates** (highlighting overdue deliveries automatically).
- **Clinics & Medical Pharmacies** (`clinic`) recording patient checkups, lab fees, medicine courses, and follow-up dates.
- **Mobile, Electronics & Service Repair** (`repair`) tracking repair job cards, upfront advances, and pickup dates.
- **Tiffin, Bakery & Catering** (`tiffin`) managing custom cake orders, monthly tiffin subscriptions, and catering balances.

---

## Key Features
- **Multilingual Voice & Typing Entry (Marathi, Hindi, Hinglish, English)**: Understands digits and number words across Marathi, Hindi, and English (`पाचशे`, `five hundred`, `२ किलो`), customer/patient names, quantities, prices, `advance_paid`, and `delivery_date` (`25 December`, `उद्या`, `tomorrow`).
- **"Save Only After Yes" + Marathi Read-Back**: Extracts an editable draft, speaks back the summary in the selected language, and saves only after confirmation (`"Yes"` / `"होय"` / `"Confirm & Save Order"`).
- **Sector-Tailored Experience**: Customizes sample commands, input labels, and placeholders for each business sector, and lets new owners choose their sector at sign-up or switch anytime in Settings.
- **No-Key Mode Included**: Works out of the box without any API key using a built-in local rule-based parser and Chrome/Edge Web Speech recognition.
- **Advance & Delivery Tracking**: Automatically computes `Pending Balance = Total Amount - Advance Paid`, displays delivery/follow-up dates on cards and receipts, and highlights overdue unpaid orders in red.
- **Live Ledger with One-Tap Status Toggle & Safe Edit**: Mark any order as **Paid** or **Pending** directly from the ledger (persisted to SQLite), and edit saved orders in place without creating duplicates.
- **SQLite WAL Persistence**: Stores owners, sessions, customers, and orders in SQLite with Write-Ahead Logging (`bolsaathi.db`, `-wal`, `-shm`) on a persistent `/app/data` Docker volume.
- **Excel (.xlsx) & PDF Reports**: Export multi-sheet Excel workbooks (`Records Ledger`, `Daily Data Analysis`, `Customer Totals`), and download A4 analysis PDFs or A5 receipt PDFs with UPI QR codes.

---

## Quick Start with Docker Compose (Recommended)

No `.env` file or API key is required to build and run the full application.

```bash
docker compose up --build
```

Then open **`http://localhost:3000`** in **Google Chrome** or **Microsoft Edge**.

To stop and restart while preserving all SQLite records:
```bash
docker compose down
docker compose up
```
> Do not pass `-v` to `docker compose down` if you want to keep the `bolsaathi_data` volume.

---

## Multi-Sector Demo Logins (Judge Quick Access)
On first startup, BolSaathi automatically seeds **4 sector-specific demo owner accounts** (password **`demo1234`** for all), each pre-loaded with 3 realistic Marathi-named sample orders (including overdue advance orders, settled paid orders, and upcoming deliveries):

| Sector | Business Name | Email | Password |
|---|---|---|---|
| Kirana & General Store | Mahalaxmi Kirana Store | `demo@bolsaathi.app` | `demo1234` |
| Tailor & Boutique | Shree Ganesh Tailors & Boutique | `tailor.demo@bolsaathi.app` | `demo1234` |
| Clinic & Medical | Sahyadri Clinic & Medicals | `clinic.demo@bolsaathi.app` | `demo1234` |
| Mobile & Service Repair | Om Sai Mobile & Repair | `repair.demo@bolsaathi.app` | `demo1234` |

You can click any **1-Click Demo Login** card on the sign-in screen, or switch to **Create Account** to register a new owner in any sector (including **Tiffin, Bakery & Catering**).

---

## What Works Without Any API Key (No-Key Mode)
When `GEMINI_API_KEY` is omitted or left blank:
- Container startup, `/api/health`, owner login/registration, and demo seeding work normally.
- Typing box & sample sentence buttons parse Marathi, Hindi, Hinglish, and English orders locally (including number words, `advance`, `delivery_date`, `"Yes"/"होय"` save confirmation, `"Undo"`, and `"Aaj ka hisaab"`).
- Microphone recording uses Chrome/Edge Web Speech API paired with the local rule-based parser.
- Live Ledger, Paid/Pending toggle, Edit-in-place, Aaj Ka Hisaab, Insights tab, Excel export, PDF receipts, and SQLite persistence all work 100% locally.

---

## Adding the Optional Gemini API Key
Adding a Gemini API key enables server-side multimodal audio transcription (helpful outside Chrome/Edge or for noisy/mixed audio) and LLM-generated daily insights.

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Set `GEMINI_API_KEY=your_actual_key` in `.env` (never commit `.env`).
3. Start or rebuild:
   ```bash
   docker compose up --build
   ```

---

## Running Without Docker (Local Node.js)
Requires **Node.js 22.13+** (tested on `v22.23.5`) for built-in `node:sqlite`.

```bash
npm install
npm run build
npm run start
```
For development mode with Vite middleware:
```bash
npm run dev
```
Open `http://localhost:3000` in Chrome or Edge.

---

## Architecture
- **Frontend (`src/`)**: React 19, TypeScript, Tailwind CSS v4, `jspdf` + `jspdf-autotable`, `xlsx`, `qrcode.react`, Web Speech API (`SpeechRecognition` + `speechSynthesis`).
- **Backend (`server.ts`)**: Express server serving the built Vite SPA (`dist/`) in production, owner authentication (scrypt password hashing + HMAC-signed `SESSION_SECRET` cookies/tokens), SQLite REST endpoints (`/api/records`, `/api/records/:receiptId/status`, `/api/customers`), and `/api/gemini/extract` + `/api/gemini/insights` with automatic fallback to `ruleParser.ts`.
- **Database (`db.ts`)**: Node.js built-in `node:sqlite` (`DatabaseSync`) in WAL mode stored in `$DATA_DIR/bolsaathi.db` (`/app/data/bolsaathi.db` in Docker), with safe `PRAGMA table_info` migrations for `advance_paid` and `delivery_date` and WAL `TRUNCATE` checkpointing on `SIGTERM`/`SIGINT`.
- **Rule Parser (`ruleParser.ts`)**: Server-side multilingual parser supporting Devanagari/Roman Marathi, Hindi, and English numbers, relative/explicit dates (`उद्या`, `25 December`), advance amounts, draft modifications, and confirmation keywords.

---

## Known Limits
- **Mixed-language speech recognition is imperfect**: Rapid code-switching between Marathi, Hindi, and English can occasionally mishear proper nouns; the **Review Draft ("save only after yes")** card lets owners verify or tweak fields before saving.
- **Browser microphone API**: Browser Web Speech transcription requires **Google Chrome** or **Microsoft Edge**.
- **Microphone permissions**: Browser microphone capture requires **`http://localhost:3000`** or **`HTTPS`**.

---

## 10 Sample Sentences to Test
1. `Suresh 2 shirt 1500 advance five hundred delivery 25 December`
2. `रमेश पाटील यांच्या नावावर २ किलो साखर ९० रुपये उद्या डिलिव्हरी`
3. `Sunita Deshmukh 1 saree fall pico 600 advance 200 delivery tomorrow`
4. `Ramesh ke naam pe 3 kilo cheeni 135 rupaye aur 1 liter tel 160 rupaye likho, paid hai`
5. `अमोल शिंदे ५ किलो तांदूळ ३५० रुपये उधार डिलिव्हरी 25 December`
6. `Priya Kulkarni 2kg atta 95 rupees, 1L milk 64 rupees pending`
7. `advance पांच सौ और delivery उद्या` *(spoken while a draft is open to update it)*
8. `होय` / `Yes` *(spoken or typed while a draft is open to confirm and save)*
9. `Aaj ka total hisaab kitna hua?` *(daily revenue & pending Udhaar query)*
10. `Last entry delete karo` *(undoes the latest saved entry)*
#   B o l S a a t h i  
 