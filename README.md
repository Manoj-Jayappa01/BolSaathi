# 🎙️ BolSaathi (बोलसाथी)

### India runs on voice. Your shop's *munshi* should too.

**BolSaathi** is a voice-first digital ledger, billing assistant and order tracker for Indian kirana stores, tailors, clinics, repair shops and tiffin/bakery businesses. The owner just **speaks or types in Marathi, Hindi, Hinglish or English**. BolSaathi turns it into a structured bill, reads it back, and saves it **only after the owner says "Yes / होय"**.

> Built for the **Scaler × Wispr Flow Hackathon**.

---

## 🧩 The Problem

Millions of small business owners in India still keep accounts in paper *khata* books. Most billing apps assume the owner can type in English on a small screen, and they don't understand how people actually talk: Marathi and Hindi mixed with English, number words like *"पाचशे"*, and dates like *"उद्या"*.

The result is lost udhaar (credit) records, forgotten delivery dates, and no clear picture of the day's business.

## 💡 The Solution

Say it the way you'd say it to a human munshi:

> *"Suresh 2 shirt 1500 advance five hundred delivery 25 December"*
> *"रमेश पाटील यांच्या नावावर २ किलो साखर ९० रुपये उद्या डिलिव्हरी"*

BolSaathi then:

1. **Extracts** the customer, items, quantities, prices, advance and delivery date.
2. **Shows an editable draft** and **speaks it back** in the owner's language.
3. **Saves only after confirmation** ("Yes" / "होय" / tap Save).
4. Updates the ledger, pending balances, daily summary and receipts.

---

## ✨ Key Features

| Feature | What it does |
|---|---|
| **Multilingual voice and text entry** | Marathi, Hindi, Hinglish and English. Understands number words (`पाचशे`, `five hundred`), digits (`२ किलो`) and relative or explicit dates (`उद्या`, `tomorrow`, `25 December`). |
| **"Save only after Yes"** | An editable review draft plus a spoken read-back, so a mis-heard name or amount never silently reaches the books. |
| **Live draft corrections** | While a draft is open, say *"advance पांच सौ और delivery उद्या"* to update it, or *"Yes"* to confirm. |
| **Advance and delivery tracking** | Pending balance = Total − Advance. Delivery dates show on cards and receipts. **Overdue unpaid orders are highlighted in red.** |
| **Live Ledger** | One-tap Paid/Pending toggle, edit in place (no duplicates), and delete. |
| **Customer khata** | Per-customer totals, spend, paid amount and pending udhaar, with one-tap settle. |
| **Aaj Ka Hisaab** | Today's revenue and pending udhaar. Ask by voice: *"Aaj ka total hisaab kitna hua?"* |
| **Insights** | Daily analysis with a headline, highlights, an udhaar alert and a tip for tomorrow. |
| **Receipts and reports** | A5 PDF receipts with a **UPI QR code**, A4 analysis PDFs, and multi-sheet **Excel** workbooks (`Records Ledger`, `Daily Data Analysis`, `Customer Totals`). |
| **5 business sectors** | Kirana, Tailor/Boutique, Clinic/Medical, Mobile/Electronics Repair, and Tiffin/Bakery/Catering. Sample commands, labels and placeholders adapt to the sector. |
| **Works with no API key** | A built-in rule-based parser handles everything offline. Adding Gemini is optional. |
| **Undo** | *"Last entry delete karo"* removes the latest saved entry. |

---

## 🧠 How It Works

```
 Voice (Web Speech / mic audio)  ──┐
 Typed text / Wispr Flow dictation ─┴─►  POST /api/gemini/extract
                                              │
                      ┌───────────────────────┴───────────────────────┐
                      │ GEMINI_API_KEY set?                           │
                      ▼ yes                                            ▼ no / error
        Gemini (multimodal, strict JSON schema)          ruleParser.ts (local, multilingual)
                      └───────────────────────┬───────────────────────┘
                                              ▼
                       Editable draft + spoken read-back (speechSynthesis)
                                              │  "Yes / होय"
                                              ▼
                       Express REST API ──► SQLite (WAL) ──► Ledger · Khata · PDF · Excel
```

If Gemini is slow, rate-limited or unreachable, the server **automatically falls back** to the local parser, so the demo never dead-ends.

### 🎤 Using Wispr Flow
The Voice Entry screen includes a **Quick-Dictate box**. On desktop, dictate into it with **Wispr Flow** in any language mix and the same extraction pipeline runs on the text.

---

## 🛠️ Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Motion, Lucide icons
- **Voice:** Web Speech API (`SpeechRecognition` + `speechSynthesis`), with optional server-side Gemini audio transcription
- **Backend:** Node.js + Express (TypeScript, run with `tsx`)
- **Database:** SQLite via Node's built-in `node:sqlite`, in WAL mode
- **AI (optional):** Google Gemini through `@google/genai`, called server-side only
- **Exports:** `jspdf` + `jspdf-autotable` (PDF), `xlsx` (Excel), `qrcode.react` (UPI QR)

### Security notes
- Owner accounts use **scrypt** password hashing.
- Sessions use **HMAC-signed tokens** in HttpOnly cookies, with CSRF protection on cookie-authenticated writes.
- All data is **scoped per owner**.
- Free-text fields are **sanitized against spreadsheet formula injection** (`=`, `+`, `-`, `@`) before storage and export.
- The Gemini key lives on the server only and is never sent to the browser.

---

## 🚀 Run It Locally

**Requirements:** Node.js **22.13+** (needed for built-in `node:sqlite`) and **Chrome or Edge** (for microphone speech recognition).

```bash
npm install
npm run build
npm run start
```

Open **http://localhost:3000**.

For development with Vite middleware:

```bash
npm run dev
```

### Optional: enable Gemini

```bash
cp .env.example .env
# then set GEMINI_API_KEY=your_key in .env
```

| Variable | Purpose | Default |
|---|---|---|
| `PORT` | HTTP port | `3000` |
| `DATA_DIR` | Where the SQLite files are stored | `./data` |
| `SESSION_SECRET` | Signs session tokens (random per start if blank) | *(blank)* |
| `GEMINI_API_KEY` | Enables audio transcription and AI insights | *(blank: No-Key Mode)* |

**Without a key:** sign-in, voice and typed entry (local parser), ledger, Aaj Ka Hisaab, Insights, PDF and Excel export, and SQLite persistence all work. Gemini adds server-side audio transcription (useful outside Chrome/Edge or with noisy audio) and LLM-written insights.

---

## 🔑 Judge Quick Access: Demo Logins

Four sector-specific demo accounts are seeded on first start, each with sample orders (overdue advances, paid orders and upcoming deliveries). The sign-in screen has **1-Click Demo Login** cards. Password for all is **`demo1234`**.

| Sector | Business | Email |
|---|---|---|
| Kirana & General Store | Mahalaxmi Kirana Store | `demo@bolsaathi.app` |
| Tailor & Boutique | Shree Ganesh Tailors & Boutique | `tailor.demo@bolsaathi.app` |
| Clinic & Medical | Sahyadri Clinic & Medicals | `clinic.demo@bolsaathi.app` |
| Mobile & Service Repair | Om Sai Mobile & Repair | `repair.demo@bolsaathi.app` |

You can also **Create Account** and pick any sector, including Tiffin, Bakery & Catering.

---

## 🧪 Try These Sentences

1. `Suresh 2 shirt 1500 advance five hundred delivery 25 December`
2. `रमेश पाटील यांच्या नावावर २ किलो साखर ९० रुपये उद्या डिलिव्हरी`
3. `Sunita Deshmukh 1 saree fall pico 600 advance 200 delivery tomorrow`
4. `Ramesh ke naam pe 3 kilo cheeni 135 rupaye aur 1 liter tel 160 rupaye likho, paid hai`
5. `अमोल शिंदे ५ किलो तांदूळ ३५० रुपये उधार डिलिव्हरी 25 December`
6. `Priya Kulkarni 2kg atta 95 rupees, 1L milk 64 rupees pending`
7. `advance पांच सौ और delivery उद्या` *(while a draft is open, updates it)*
8. `होय` / `Yes` *(while a draft is open, confirms and saves)*
9. `Aaj ka total hisaab kitna hua?` *(today's revenue and pending udhaar)*
10. `Last entry delete karo` *(undoes the latest saved entry)*

---

## 📁 Project Structure

```
├── server.ts          # Express API: auth, records, customers, Gemini endpoints
├── db.ts              # SQLite schema, migrations, queries, demo seeding
├── ruleParser.ts      # Offline Marathi/Hindi/Hinglish/English order parser
├── src/
│   ├── App.tsx        # App shell and tabs
│   ├── components/    # VoiceConsole, LiveLedger, AajKaHisaab, InsightsSection,
│   │                  # ReceiptModal, SettingsDrawer, OwnerAuthPanel, ...
│   └── utils/         # sectors, analytics, pdf, sheets (Excel), security, speech
└── .env.example
```

### API at a glance
`/api/health` · `/api/auth/{register,login,logout,me,sector}` · `/api/records` (+ `/bulk`, `/:id/status`) · `/api/customers` (+ `/:id/settle`) · `/api/gemini/extract` · `/api/gemini/insights`

---

## ⚠️ Known Limits

- **Code-switching:** rapid mixing of Marathi, Hindi and English can mishear proper nouns. The review-draft step lets the owner fix anything before saving.
- **Browser support:** in-browser speech recognition needs Chrome or Edge.
- **Microphone access** requires `http://localhost` or HTTPS.

## 🔭 What's Next

- WhatsApp and SMS payment reminders for pending udhaar
- More regional languages (Gujarati, Tamil, Bengali)
- Offline-first PWA for patchy connectivity
- GST-ready invoices

---

## 🙌 Credits

Built for the **Scaler × Wispr Flow Hackathon**, using Wispr Flow dictation for hands-free spec and prompting, Google Gemini for multimodal extraction, and Google AI Studio for scaffolding.

*Made with ❤️ for the owners who keep India's neighbourhoods running.*
