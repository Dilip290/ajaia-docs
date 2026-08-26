-- ============================================================
-- Ajaia Docs — Supabase Schema
-- Run this in your Supabase SQL Editor
-- ============================================================

-- ─── PROFILES ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.profiles (
  id          UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email       TEXT NOT NULL,
  full_name   TEXT,
  avatar_url  TEXT,
  created_at  TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Trigger: auto-create profile when a user signs up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1))
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ─── DOCUMENTS ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.documents (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title       TEXT NOT NULL DEFAULT 'Untitled Document',
  content     TEXT NOT NULL DEFAULT '',
  owner_id    UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at  TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_documents_owner_id ON public.documents(owner_id);
CREATE INDEX IF NOT EXISTS idx_documents_updated_at ON public.documents(updated_at DESC);

-- Trigger: auto-update updated_at
CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS documents_updated_at ON public.documents;
CREATE TRIGGER documents_updated_at
  BEFORE UPDATE ON public.documents
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- ─── DOCUMENT SHARES ────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.document_shares (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id  UUID NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  user_id      UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  permission   TEXT NOT NULL DEFAULT 'editor' CHECK (permission IN ('editor', 'viewer')),
  created_at   TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE (document_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_shares_document_id ON public.document_shares(document_id);
CREATE INDEX IF NOT EXISTS idx_shares_user_id ON public.document_shares(user_id);

-- ─── ROW LEVEL SECURITY ─────────────────────────────────────
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_shares ENABLE ROW LEVEL SECURITY;

-- profiles: users can read all profiles (needed for sharing by email),
--           but only update their own
DROP POLICY IF EXISTS "profiles_select" ON public.profiles;
CREATE POLICY "profiles_select" ON public.profiles
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE USING (auth.uid() = id);

-- documents: owner has full access
DROP POLICY IF EXISTS "documents_owner_all" ON public.documents;
CREATE POLICY "documents_owner_all" ON public.documents
  FOR ALL USING (auth.uid() = owner_id);

-- documents: shared users can select and update
DROP POLICY IF EXISTS "documents_shared_select" ON public.documents;
CREATE POLICY "documents_shared_select" ON public.documents
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.document_shares ds
      WHERE ds.document_id = id AND ds.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "documents_shared_update" ON public.documents;
CREATE POLICY "documents_shared_update" ON public.documents
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.document_shares ds
      WHERE ds.document_id = id AND ds.user_id = auth.uid()
        AND ds.permission = 'editor'
    )
  );

-- document_shares: owner can manage shares for their documents
DROP POLICY IF EXISTS "shares_owner_all" ON public.document_shares;
CREATE POLICY "shares_owner_all" ON public.document_shares
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.documents d
      WHERE d.id = document_id AND d.owner_id = auth.uid()
    )
  );

-- document_shares: shared users can see their own share records
DROP POLICY IF EXISTS "shares_shared_select" ON public.document_shares;
CREATE POLICY "shares_shared_select" ON public.document_shares
  FOR SELECT USING (auth.uid() = user_id);

-- ─── STORAGE BUCKET ─────────────────────────────────────────
-- Run this separately in Supabase dashboard if preferred:
-- INSERT INTO storage.buckets (id, name, public) VALUES ('uploads', 'uploads', false)
-- ON CONFLICT DO NOTHING;
