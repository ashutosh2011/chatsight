# ChatSight

ChatSight turns an exported WhatsApp chat into an interactive dashboard: who talks most, when, how fast people reply, streaks, heatmaps, words, emojis, links, search, a "Wrapped" story and a shareable stats card.

**Private by design.** Parsing, statistics and AI all run in your browser. The chat file is never uploaded anywhere.

## Features
- Parser for Android and iPhone exports (`.txt` or `.zip`), 12h/24h clocks, day-first and month-first dates, multi-line messages, media, deleted and edited messages, 1:1 and group chats.
- 40+ statistics computed in a Web Worker: reply times, conversation starters and enders, double texts, late-night messages, streaks, longest silence, calendar and weekday-by-hour heatmaps, monthly keywords (TF-IDF), top words, phrases, emojis and sites.
- Full-text search with context and a word-trend chart.
- On-device AI (free, open models, downloaded once and cached by the browser):
  - Sentiment over time: `Xenova/distilbert-base-multilingual-cased-sentiments-student` (transformers.js)
  - Emotions: `MicahB/emotion_text_classifier`
  - Topics: `Xenova/all-MiniLM-L6-v2` embeddings + k-means
  - Ask your chat and an AI story: small instruct models (Qwen2.5, Llama 3.2) through WebLLM on WebGPU, with BM25 retrieval over the chat
- Wrapped story mode, PNG share card (no message text), JSON export.

## Run locally
```bash
cd frontend/dashboard
npm install
npm run dev
```
Open http://localhost:3000 and pick "Try a demo chat" to use the bundled fictional chat.

## Structure
- `lib/` parser, stats, search, AI clients and Web Workers (`lib/workers/`)
- `components/` landing, dashboard sections, charts (custom SVG), AI Lab, Wrapped, share card
- `app/` Next.js app router pages

The `backend/` folder holds the original Flask API; the current app no longer needs it.
