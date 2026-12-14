# FastRead

A distraction-free MERN stack speed-reading application designed for people who have difficulty focusing or attention disorders. It displays **one word at a time** in a dark-mode interface and highlights a focal character in each word so your eyes stay anchored in one calm spot.

## Features

- **Single-Word RSVP Display**: Over half of the screen is dedicated to displaying one white word at a time on a deep dark background.
- **Focal Character Highlighting**:
  - **3+ letter words**: Highlights the **2nd character** (e.g., `where` → **h**, `from` → **r**).
  - **1–2 letter words**: Highlights the **1st character** (e.g., `hi` → **h**, `by` → **b**).
  - The highlighted character stays locked at the horizontal center of the screen to minimize eye movement.
- **Interactive Controls**:
  - **Play / Pause**, **Restart**, **Rewind (-10 words)**, and **Fast Forward (+10 words)**.
  - **Speed Control**: Slider (80–800 WPM), `±25 WPM` step buttons, and quick presets (**Calm**, **Steady**, **Fast**, **Turbo**).
  - **Read Aloud**: Speaks the remaining text using the browser's `speechSynthesis` API.
  - **Highlight Color (R / G / B)**: Switch the focal character color between **Red**, **Green**, and **Blue**.
  - **Font Switcher with Live Demo**: Preview and switch between `JetBrains Mono`, `Atkinson Hyperlegible`, `Inter Sans`, `Space Grotesk`, and `Merriweather Serif`.
  - **Custom Text & Saved Passages**: Paste your own text to read immediately or save passages to MongoDB.

## Project Structure

`client` and `server` maintain separate `package.json` and `node_modules` directories:

```text
fastread/
├── client/          # React + Vite frontend
│   ├── src/
│   │   ├── utils/wordHighlight.js
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   └── package.json
└── server/          # Node.js + Express + Mongoose backend
    ├── models/Passage.js
    ├── routes/passages.js
    ├── index.js
    ├── .env.example
    └── package.json
```

## Getting Started

### 1. Backend (`server`)

```powershell
cd server
npm install
```

Copy `server/.env.example` to `server/.env` and update `MONGODB_URI` if needed (defaults to `mongodb://127.0.0.1:27017/fastread`). If MongoDB is not running locally, the server automatically falls back to an in-memory store seeded with sample passages.

Start the API server:

```powershell
npm run dev
```

The API runs on `http://localhost:5000`.

### 2. Frontend (`client`)

In a second terminal:

```powershell
cd client
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

## Keyboard Shortcuts

- `Space` — Play / Pause
- `ArrowLeft` — Rewind 10 words
- `ArrowRight` — Fast Forward 10 words

## API Endpoints

- `GET /api/health` — Returns server status and active storage mode (`mongodb` or `memory-fallback`)
- `GET /api/passages` — List saved passages
- `POST /api/passages` — Create a new passage
- `PATCH /api/passages/:id` — Update WPM, position, or highlight color
- `DELETE /api/passages/:id` — Delete a passage
