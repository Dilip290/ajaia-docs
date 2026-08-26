# AI-Native Workflow Note

This note details how AI tools were integrated into the development process of **Ajaia Docs**, where AI accelerated work, where human judgment altered or rejected AI proposals, and how correctness was verified.

---

## 1. AI Tools Utilized

- **Antigravity (Google DeepMind Agentic Coding System)**: Used as the primary pairing assistant for autonomous workspace orchestration, file generation, incremental test verification, and build diagnostics.
- **Specialized Research Subagents**: Used to conduct targeted dependency research across the latest package registries (Next.js 16, React 19, Tiptap v3, Supabase SSR patterns).

---

## 2. Where AI Materially Accelerated Delivery

1. **Ecosystem & Version Compatibility Discovery**:
   - Spawning an isolated research subagent surfaced that Next.js 16 requires React 19, and Tiptap v3 bundled the Underline extension into `StarterKit` (which previously caused duplicate extension fatal errors in Tiptap v2). This saved hours of debugging dependency conflicts.
2. **Boilerplate Reduction**:
   - Fast scaffolding of repetitive PostgreSQL RLS policies, TypeScript interfaces (`types/supabase.ts`), and Supabase SSR cookie handling patterns (`middleware.ts`, `server.ts`, `client.ts`).
3. **Automated Test Generation**:
   - Instant authoring of comprehensive permission matrix tests (15 permission tests covering owner, editor, and unauthorized user vectors) and boundary tests for file parsers.

---

## 3. Human Decisions, Overrides & Rejected AI Output

1. **Rejected Over-Engineered Multiplayer Stacks**:
   - Initial AI suggestions proposed adding Liveblocks or Yjs WebSockets for real-time multiplayer cursors. This was intentionally rejected to respect the 4–6 hour timebox constraint and avoid flaky network mocks during review.
2. **Corrected Supabase Auth Middleware Pattern**:
   - Default generic boilerplate often uses `supabase.auth.getSession()` on the server side. As a security best practice, this was overridden with `supabase.auth.getUser()`, which validates the JWT with the Supabase Auth server and prevents spoofing vulnerabilities.
3. **HTML Sanitization on File Import**:
   - Raw AI output for `.md` and `.docx` parsing passed HTML directly into the editor. A human engineering review identified the XSS vulnerability vector and mandated wrapping all outputs with `DOMPurify.sanitize()`.
4. **Offline Sync Queue Design**:
   - Simplified the sync mechanism to an IndexedDB FIFO queue rather than an overly complex vector clock engine, keeping the architecture easy to reason about and robust.

---

## 4. Verification & Reliability Protocol

To ensure software correctness and avoid "hallucinated completeness":
- **Automated Verification**: Ran Vitest across all permissions, file parsing, and document helpers (23/23 tests passing).
- **TypeScript Strictness**: Type checking executed via `tsc --noEmit`.
- **Zero Mock Fallbacks in DB**: Real PostgreSQL schema with trigger-based profile sync and true database-level RLS policies.
- **Fail-Safe UI States**: Handled edge cases including invalid file sizes, malformed extensions, network disconnects during typing, and unauthorized document access.
