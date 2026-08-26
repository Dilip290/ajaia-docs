# Ajaia Docs

A lightweight, collaborative, AI-native rich-text document editor inspired by Google Docs, built for fast team workflows with full-stack persistence, offline caching, and granular access control.

---

## Live Product & Demo

- **Live Application URL**: [https://ajaia-docs.vercel.app](https://ajaia-docs.vercel.app) *(or your deployed Vercel URL)*
- **Walkthrough Video**: See [`VIDEO_URL.txt`](./VIDEO_URL.txt) for the 3–5 minute Loom / YouTube walkthrough.

### Demo Accounts for Reviewers
To test document creation, autosave, and multi-user document sharing out of the box, use the following seeded accounts:

| User | Email | Password | Role |
|---|---|---|---|
| **Dilip** | `dilip@ajaiadocs.com` | `DemoPassword123!` | Owner / Collaborator |
| **Alex** | `alex@ajaiadocs.com` | `DemoPassword123!` | Collaborator |

---

## Core Capabilities

1. **Document Creation & Editing**:
   - Create new documents with instant editor redirection.
   - Inline document renaming with validation and backend synchronization.
   - Rich-text editing powered by Tiptap (Bold, Italic, Underline, Headings H1–H3, Bulleted & Numbered lists, Horizontal rules, Undo/Redo).
2. **Persistence & Autosave**:
   - Debounced autosave (800ms) prevents database thrashing while ensuring changes are saved immediately.
   - Visual autosave status badge (`Saving...`, `Saved`, `Offline — saved locally`, `Save failed`).
   - Reload / refresh preserves formatting, titles, and structure intact.
3. **Local-First & Offline Support**:
   - IndexedDB caching via `idb` keeps previously viewed documents accessible offline.
   - Offline modifications are captured locally and synced to Supabase when internet connectivity is restored.
4. **File Import & Parsing**:
   - Import `.txt`, `.md`, and `.docx` (Microsoft Word) files directly from the dashboard.
   - Automatic filename extraction for titles and HTML conversion for the editor.
   - Strict client-side file size (< 5MB) and MIME/extension validation with DOMPurify sanitization.
5. **Access Control & Sharing**:
   - Owner-level control: Only owners can invite collaborators, delete documents, or remove access.
   - Collaborator access: Invited users receive real-time access to edit shared documents.
   - PostgreSQL Row Level Security (RLS) policies enforce security directly in the database layer.

---

## Technology Stack

- **Framework**: Next.js 16 (App Router) + React 19 + TypeScript
- **Styling**: Tailwind CSS v4
- **Rich Text Editor**: Tiptap v3 (`@tiptap/react`, `@tiptap/starter-kit`, `@tiptap/extension-placeholder`)
- **Database & Auth**: Supabase (PostgreSQL + Row-Level Security + Supabase Auth)
- **Local Persistence**: IndexedDB via `idb`
- **File Parsing**: `marked` (Markdown), `mammoth` (Word DOCX), `isomorphic-dompurify` (Sanitization)
- **Testing**: Vitest + React Testing Library + JSDOM
- **UI & Icons**: Lucide React + Sonner (Toasts)
- **Deployment**: Vercel

---

## Local Setup & Run Instructions

### Prerequisites
- Node.js >= 20.9.0 (Node 22 recommended)
- npm >= 10.0.0
- A Supabase project (Free tier)

### 1. Clone & Install Dependencies
```bash
git clone <your-repo-url>
cd "Ajaia Docs"
npm install
```

### 2. Environment Variables
Create a `.env.local` file in the root directory:
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
```

### 3. Database Setup (Supabase)
1. Open your Supabase Project Dashboard.
2. Go to **SQL Editor** -> **New query**.
3. Copy and run the entire SQL script from [`supabase/schema.sql`](./supabase/schema.sql).
   - This sets up `profiles`, `documents`, and `document_shares` tables.
   - Enables Row-Level Security (RLS) and triggers for user creation and updated timestamps.
4. Create the two demo accounts in **Authentication** -> **Users** -> **Add User**:
   - `dilip@ajaiadocs.com` (password: `DemoPassword123!`)
   - `alex@ajaiadocs.com` (password: `DemoPassword123!`)

### 4. Run Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

### 5. Running Tests & Quality Checks
```bash
# Run unit tests
npm run test

# Type checking
npm run type-check

# Linting
npm run lint

# Production build test
npm run build
```

---

## Testing the End-to-End Workflow

1. **Sign in** with `dilip@ajaiadocs.com`.
2. Click **New Document** -> Add content, test bold/italic/headings/lists.
3. Observe the top-right **"Saved"** badge.
4. Click the title to rename it to `Q3 Product Strategy`.
5. Click **Share** -> Enter `alex@ajaiadocs.com` -> Click **Share**.
6. Sign out and sign in with `alex@ajaiadocs.com`.
7. Notice the document under **"Shared With Me"**.
8. Open and edit the document as Alex.
9. Try importing a `.txt`, `.md`, or `.docx` file from the dashboard to verify instant conversion.
10. Open DevTools -> Network -> set to **Offline** -> edit document -> observe **"Offline — saved locally"** badge.

---

## License
MIT License. Created for the Ajaia LLC AI-Native Full Stack Developer Assignment.
