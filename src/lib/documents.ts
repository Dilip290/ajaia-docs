import { createClient } from '@/lib/supabase/client'
import { isSupabaseConfigured, DEMO_USERS } from '@/lib/auth'
import {
  saveDocumentLocally,
  getDocumentLocally,
  getAllLocalDocuments,
  deleteDocumentLocally,
} from '@/lib/offline/indexeddb'
import type { Document, DocumentShare, Profile } from '@/types/supabase'

const LOCAL_SHARES_KEY = 'ajaia_local_shares'

function getLocalShares(): { document_id: string; user_id: string; permission: 'editor' | 'viewer'; created_at: string }[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = localStorage.getItem(LOCAL_SHARES_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

function saveLocalShares(shares: any[]) {
  if (typeof window === 'undefined') return
  localStorage.setItem(LOCAL_SHARES_KEY, JSON.stringify(shares))
}

// ─── DOCUMENTS ──────────────────────────────────────────────────────────────

/**
 * Create a new document owned by the current user.
 */
export async function createDocument(ownerId: string): Promise<Document> {
  const newDoc: Document = {
    id: `doc-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    title: 'Untitled Document',
    content: '',
    owner_id: ownerId,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }

  if (isSupabaseConfigured()) {
    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from('documents')
        .insert({ title: 'Untitled Document', content: '', owner_id: ownerId })
        .select()
        .single()

      if (!error && data) {
        await saveDocumentLocally(data)
        return data
      }
    } catch {
      // Fall through to local save
    }
  }

  // Local fallback
  await saveDocumentLocally(newDoc)
  return newDoc
}

/**
 * Get all documents owned by the current user.
 */
export async function getMyDocuments(ownerId: string): Promise<Document[]> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from('documents')
        .select('*')
        .eq('owner_id', ownerId)
        .order('updated_at', { ascending: false })

      if (!error && data) {
        for (const doc of data) {
          await saveDocumentLocally(doc)
        }
        return data
      }
    } catch {
      // Fall through to local
    }
  }

  // Local fallback from IndexedDB
  const localDocs = await getAllLocalDocuments()
  return localDocs
    .filter((doc) => doc.owner_id === ownerId)
    .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())
}

/**
 * Get all documents shared with the current user (not owned by them).
 */
export async function getSharedDocuments(
  userId: string
): Promise<(Document & { owner: Profile })[]> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from('document_shares')
        .select(`
          document_id,
          documents!inner (
            id,
            title,
            content,
            owner_id,
            created_at,
            updated_at,
            owner:profiles!owner_id (
              id,
              email,
              full_name,
              avatar_url,
              created_at
            )
          )
        `)
        .eq('user_id', userId)

      if (!error && data) {
        return (data as any[])
          .map((row: any) => row.documents)
          .filter(Boolean)
          .filter((doc: Document) => doc.owner_id !== userId)
      }
    } catch {
      // Fall through to local
    }
  }

  // Local fallback
  const shares = getLocalShares().filter((s) => s.user_id === userId)
  const sharedDocs: (Document & { owner: Profile })[] = []

  for (const s of shares) {
    const doc = await getDocumentLocally(s.document_id)
    if (doc) {
      const ownerEmail = Object.keys(DEMO_USERS).find((k) => DEMO_USERS[k].id === doc.owner_id) || 'owner@ajaiadocs.com'
      const ownerProfile: Profile = {
        id: doc.owner_id,
        email: ownerEmail,
        full_name: DEMO_USERS[ownerEmail]?.full_name || 'Owner',
        avatar_url: null,
        created_at: doc.created_at,
      }
      sharedDocs.push({ ...doc, owner: ownerProfile })
    }
  }

  return sharedDocs
}

/**
 * Get a single document by ID.
 */
export async function getDocument(id: string): Promise<Document | null> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from('documents')
        .select('*')
        .eq('id', id)
        .maybeSingle()

      if (!error && data) {
        await saveDocumentLocally(data)
        return data
      }
    } catch {
      // Fall through to local
    }
  }

  const local = await getDocumentLocally(id)
  return local ? (local as Document) : null
}

/**
 * Update a document's title and/or content.
 */
export async function updateDocument(
  id: string,
  updates: { title?: string; content?: string }
): Promise<Document> {
  const localDoc = await getDocumentLocally(id)
  const updatedDoc: Document = {
    id,
    title: updates.title ?? localDoc?.title ?? 'Untitled Document',
    content: updates.content ?? localDoc?.content ?? '',
    owner_id: localDoc?.owner_id ?? '',
    created_at: localDoc?.created_at ?? new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }

  // Always save locally
  await saveDocumentLocally(updatedDoc)

  if (isSupabaseConfigured()) {
    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from('documents')
        .update(updates)
        .eq('id', id)
        .select()
        .single()

      if (!error && data) {
        return data
      }
    } catch {
      // Ignore
    }
  }

  return updatedDoc
}

/**
 * Delete a document by ID.
 */
export async function deleteDocument(id: string): Promise<void> {
  await deleteDocumentLocally(id)

  if (isSupabaseConfigured()) {
    try {
      const supabase = createClient()
      await supabase.from('documents').delete().eq('id', id)
    } catch {
      // Ignore
    }
  }
}

// ─── SHARING ────────────────────────────────────────────────────────────────

/**
 * Get all shares for a document (with user profiles).
 */
export async function getDocumentShares(
  documentId: string
): Promise<(DocumentShare & { user: Profile })[]> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from('document_shares')
        .select(`
          *,
          user:profiles!user_id (*)
        `)
        .eq('document_id', documentId)

      if (!error && data) {
        return data as (DocumentShare & { user: Profile })[]
      }
    } catch {
      // Fall through to local
    }
  }

  // Local shares fallback
  const shares = getLocalShares().filter((s) => s.document_id === documentId)
  return shares.map((s) => {
    const userEmail = Object.keys(DEMO_USERS).find((k) => DEMO_USERS[k].id === s.user_id) || 'collaborator@ajaiadocs.com'
    const profile: Profile = {
      id: s.user_id,
      email: userEmail,
      full_name: DEMO_USERS[userEmail]?.full_name || userEmail.split('@')[0],
      avatar_url: null,
      created_at: s.created_at,
    }
    return {
      id: `share-${s.document_id}-${s.user_id}`,
      document_id: s.document_id,
      user_id: s.user_id,
      permission: s.permission,
      created_at: s.created_at,
      user: profile,
    }
  })
}

/**
 * Share a document with a user by email.
 */
export async function shareDocument(
  documentId: string,
  email: string,
  permission: 'editor' | 'viewer' = 'editor'
): Promise<DocumentShare & { user: Profile }> {
  const normalizedEmail = email.toLowerCase().trim()

  if (isSupabaseConfigured()) {
    try {
      const supabase = createClient()
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('email', normalizedEmail)
        .maybeSingle()

      if (profileError) throw new Error(profileError.message)
      if (!profile) throw new Error(`No user found with email: ${email}`)

      const { data, error } = await supabase
        .from('document_shares')
        .insert({ document_id: documentId, user_id: profile.id, permission })
        .select(`*, user:profiles!user_id (*)`)
        .single()

      if (error) {
        if (error.code === '23505') throw new Error('This user already has access.')
        throw new Error(error.message)
      }

      return data as DocumentShare & { user: Profile }
    } catch (err: any) {
      if (!err.message?.includes('FetchError') && !err.message?.includes('URL and Key')) {
        throw err
      }
    }
  }

  // Local mode sharing
  let targetUser = DEMO_USERS[normalizedEmail]
  const targetId = targetUser ? targetUser.id : `user-${normalizedEmail}`
  const targetProfile: Profile = {
    id: targetId,
    email: normalizedEmail,
    full_name: targetUser?.full_name || normalizedEmail.split('@')[0],
    avatar_url: null,
    created_at: new Date().toISOString(),
  }

  const existing = getLocalShares()
  if (existing.some((s) => s.document_id === documentId && s.user_id === targetId)) {
    throw new Error('This user already has access.')
  }

  const newShareRecord = {
    document_id: documentId,
    user_id: targetId,
    permission,
    created_at: new Date().toISOString(),
  }
  saveLocalShares([...existing, newShareRecord])

  return {
    id: `share-${documentId}-${targetId}`,
    ...newShareRecord,
    user: targetProfile,
  }
}

/**
 * Remove a user's access to a document.
 */
export async function removeDocumentShare(
  documentId: string,
  userId: string
): Promise<void> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = createClient()
      await supabase
        .from('document_shares')
        .delete()
        .eq('document_id', documentId)
        .eq('user_id', userId)
    } catch {
      // Ignore
    }
  }

  const existing = getLocalShares()
  saveLocalShares(existing.filter((s) => !(s.document_id === documentId && s.user_id === userId)))
}

/**
 * Get all user profiles (for sharing suggestions).
 */
export async function getAllProfiles(): Promise<Profile[]> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = createClient()
      const { data, error } = await supabase.from('profiles').select('*').order('full_name')
      if (!error && data) return data
    } catch {
      // Fall through
    }
  }

  return Object.values(DEMO_USERS).map((u) => ({
    id: u.id,
    email: u.email,
    full_name: u.full_name,
    avatar_url: null,
    created_at: new Date().toISOString(),
  }))
}
