import { openDB, type IDBPDatabase } from 'idb'
import type { Document } from '@/types/supabase'

const DB_NAME = 'ajaia-docs'
const DB_VERSION = 1
const DOCUMENTS_STORE = 'documents'
const PENDING_STORE = 'pending_sync'

interface LocalDocument {
  id: string
  title: string
  content: string
  owner_id: string
  created_at: string
  updated_at: string
  synced: boolean
}

interface PendingSync {
  id: string
  document_id: string
  updates: { title?: string; content?: string }
  timestamp: number
}

let _db: IDBPDatabase | null = null

async function getDb(): Promise<IDBPDatabase> {
  if (_db) return _db

  _db = await openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      // Documents store
      if (!db.objectStoreNames.contains(DOCUMENTS_STORE)) {
        const store = db.createObjectStore(DOCUMENTS_STORE, { keyPath: 'id' })
        store.createIndex('owner_id', 'owner_id')
        store.createIndex('synced', 'synced')
      }

      // Pending sync queue
      if (!db.objectStoreNames.contains(PENDING_STORE)) {
        db.createObjectStore(PENDING_STORE, { keyPath: 'id' })
      }
    },
  })

  return _db
}

/**
 * Save or update a document in IndexedDB.
 */
export async function saveDocumentLocally(doc: Document, synced = true): Promise<void> {
  try {
    const db = await getDb()
    await db.put(DOCUMENTS_STORE, { ...doc, synced })
  } catch (err) {
    console.warn('[IndexedDB] saveDocumentLocally failed:', err)
  }
}

/**
 * Get a document from IndexedDB by ID.
 */
export async function getDocumentLocally(id: string): Promise<LocalDocument | undefined> {
  try {
    const db = await getDb()
    return await db.get(DOCUMENTS_STORE, id)
  } catch (err) {
    console.warn('[IndexedDB] getDocumentLocally failed:', err)
    return undefined
  }
}

/**
 * Get all documents from IndexedDB.
 */
export async function getAllLocalDocuments(): Promise<LocalDocument[]> {
  try {
    const db = await getDb()
    return await db.getAll(DOCUMENTS_STORE)
  } catch (err) {
    console.warn('[IndexedDB] getAllLocalDocuments failed:', err)
    return []
  }
}

/**
 * Queue a document update for sync when back online.
 */
export async function queueForSync(
  documentId: string,
  updates: { title?: string; content?: string }
): Promise<void> {
  try {
    const db = await getDb()
    const pending: PendingSync = {
      id: documentId,
      document_id: documentId,
      updates,
      timestamp: Date.now(),
    }
    await db.put(PENDING_STORE, pending)
  } catch (err) {
    console.warn('[IndexedDB] queueForSync failed:', err)
  }
}

/**
 * Get all pending sync items.
 */
export async function getPendingSync(): Promise<PendingSync[]> {
  try {
    const db = await getDb()
    return await db.getAll(PENDING_STORE)
  } catch (err) {
    console.warn('[IndexedDB] getPendingSync failed:', err)
    return []
  }
}

/**
 * Remove a document from the pending sync queue.
 */
export async function markSynced(documentId: string): Promise<void> {
  try {
    const db = await getDb()
    await db.delete(PENDING_STORE, documentId)
    // Mark as synced in main store
    const doc = await db.get(DOCUMENTS_STORE, documentId)
    if (doc) {
      await db.put(DOCUMENTS_STORE, { ...doc, synced: true })
    }
  } catch (err) {
    console.warn('[IndexedDB] markSynced failed:', err)
  }
}

/**
 * Delete a document from IndexedDB.
 */
export async function deleteDocumentLocally(id: string): Promise<void> {
  try {
    const db = await getDb()
    await db.delete(DOCUMENTS_STORE, id)
    await db.delete(PENDING_STORE, id)
  } catch (err) {
    console.warn('[IndexedDB] deleteDocumentLocally failed:', err)
  }
}
