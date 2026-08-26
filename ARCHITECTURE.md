# Architecture Note — Ajaia Docs

## 1. Executive Summary

Ajaia Docs is built to balance the rapid development constraints of a 4–6 hour scope with production-grade engineering principles:
- **Zero fake frontend-only state**: All document models, user identities, and sharing relationships are backed by a real PostgreSQL database with Row Level Security.
- **Resilient editing & autosave**: Client-side debouncing coupled with local IndexedDB staging prevents data loss on network drops.
- **Security in depth**: Authorization is implemented both at the application layer (for instant, responsive UI states) and at the database RLS layer (the authoritative security boundary).

---

## 2. System Architecture

```text
┌────────────────────────────────────────────────────────────────────────┐
│                              CLIENT TIER                               │
│                                                                        │
│   Next.js 16 (React 19 App Router)                                     │
│   ├── Tiptap v3 ProseMirror Core (Headless Rich Text Engine)           │
│   ├── useAutosave Hook (800ms debounce + Staging Queue)                │
│   ├── File Parser Subsystem (.txt, .md via marked, .docx via mammoth)  │
│   └── IndexedDB Local Cache (idb library)                              │
└───────────────────┬───────────────────────────────┬────────────────────┘
                    │ HTTPS / Cookie Auth           │ Local Storage
                    ▼                               ▼
┌───────────────────────────────────────┐   ┌────────────────────────────┐
│              SERVER TIER              │   │     BROWSER STORAGE        │
│                                       │   │                            │
│   Next.js Middleware + Route Context  │   │  IndexedDB ('ajaia-docs')  │
│   - Session Verification (getUser())  │   │  - documents store         │
│   - JWT Refresh & Route Guards        │   │  - pending_sync queue      │
└───────────────────┬───────────────────┘   └────────────────────────────┘
                    │
                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                            SUPABASE / CLOUD                            │
│                                                                        │
│   Supabase Auth (GoTrue) ──> profiles (table sync via trigger)         │
│   PostgreSQL Engine:                                                   │
│   ├── documents (UUID, title, content, owner_id, timestamps)           │
│   ├── document_shares (document_id, user_id, permission)               │
│   └── Row Level Security (RLS) Policies (Enforce owner/editor access)  │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Key Design Decisions & Tradeoffs

### 3.1 Editor Engine: Tiptap v3 (over Draft.js or Slate)
- **Rationale**: Tiptap provides a headless, robust wrapper on top of ProseMirror, the industry-standard framework powering Notion and Google Docs alternatives. It outputs clean, semantic HTML, supports schema-based extensibility, and handles undo/redo stacks out of the box.
- **Tradeoff**: Tiptap v3 bundled marks (like Underline) directly in `StarterKit`, requiring careful dependency coordination with React 19.

### 3.2 Offline & Autosave Strategy: IndexedDB First
- **Rationale**: Relying only on `localStorage` poses size limits (~5MB across the entire origin) and blocks the main thread with synchronous serialization. Using `idb` (IndexedDB) allows asynchronous, structured document storage.
- **Sync Flow**:
  1. User edits trigger immediate asynchronous write to IndexedDB.
  2. Debounce timer (800ms) batches calls to Supabase.
  3. If the browser is offline or the server fails, changes are placed in the `pending_sync` table and replayed on the `online` event.

### 3.3 Access Control & RLS Architecture
- **Dual-Layer Guard**:
  - `src/lib/permissions.ts`: Lightweight synchronous evaluation for rendering UI buttons (e.g. hiding "Share" or "Delete" buttons for non-owners).
  - PostgreSQL RLS: The true security boundary. Unauthenticated or unauthorized SQL queries return empty results or permission errors regardless of frontend behavior.
- **Policies**:
  - `documents_owner_all`: Full CRUD for `owner_id = auth.uid()`.
  - `documents_shared_select` & `documents_shared_update`: SELECT and UPDATE access enabled only when a matching record exists in `document_shares`.

### 3.4 File Ingestion Engine
- **Supported Formats**:
  - `.txt`: Parsed into paragraph DOM nodes.
  - `.md`: Parsed into HTML using `marked` and sanitized with `isomorphic-dompurify` to prevent XSS.
  - `.docx`: Converted to HTML using `mammoth`, ensuring Word formatting maps smoothly into Tiptap structures.

---

## 4. Intentional Scoping & Deprioritizations

To deliver a reliable core within the 4–6 hour timebox:
1. **Multiplayer CRDTs (Yjs / Liveblocks)**: Deprioritized in favor of rock-solid document persistence, sharing, and offline sync. Real-time multiplayer adds WebSocket coordination overhead without adding value to single-user core document editing.
2. **Comment Threads & Suggestions**: Deferred to future roadmap iterations.
3. **Complex Role Hierarchies**: Implemented binary roles (`Owner` vs. `Can edit`), which cleanly fulfills the assignment's sharing requirements.

---

## 5. What We Would Build Next (2–4 Hours)
1. **Real-time Presence & Cursor Indicators**: Using Supabase Realtime Broadcast channels.
2. **Document Version History**: Snapshotting content deltas in a `document_versions` table on manual save or hourly intervals.
3. **Export to PDF & Markdown**: Client-side document export using `@react-pdf/renderer` or HTML-to-PDF print styles.
