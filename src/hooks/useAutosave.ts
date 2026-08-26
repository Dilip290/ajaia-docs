'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { useDebounce } from 'use-debounce'
import { updateDocument } from '@/lib/documents'
import {
  saveDocumentLocally,
  queueForSync,
  getPendingSync,
  markSynced,
} from '@/lib/offline/indexeddb'

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'offline' | 'error'

interface UseAutosaveOptions {
  documentId: string
  title: string
  content: string
  enabled?: boolean
}

interface UseAutosaveReturn {
  status: SaveStatus
  lastSaved: Date | null
  forceSave: () => Promise<void>
}

export function useAutosave({
  documentId,
  title,
  content,
  enabled = true,
}: UseAutosaveOptions): UseAutosaveReturn {
  const [status, setStatus] = useState<SaveStatus>('idle')
  const [lastSaved, setLastSaved] = useState<Date | null>(null)
  const [isOnline, setIsOnline] = useState(true)

  const [debouncedTitle] = useDebounce(title, 800)
  const [debouncedContent] = useDebounce(content, 800)

  const prevTitleRef = useRef(title)
  const prevContentRef = useRef(content)
  const isMounted = useRef(true)

  useEffect(() => {
    isMounted.current = true
    return () => { isMounted.current = false }
  }, [])

  // Track online/offline status
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true)
      syncPending()
    }
    const handleOffline = () => {
      setIsOnline(false)
      setStatus('offline')
    }

    setIsOnline(navigator.onLine)
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  const syncPending = useCallback(async () => {
    try {
      const pending = await getPendingSync()
      for (const item of pending) {
        await updateDocument(item.document_id, item.updates)
        await markSynced(item.document_id)
      }
    } catch {
      // Sync failed silently — will retry on next online event
    }
  }, [])

  const save = useCallback(
    async (t: string, c: string) => {
      if (!enabled) return
      if (t === prevTitleRef.current && c === prevContentRef.current) return

      prevTitleRef.current = t
      prevContentRef.current = c

      const updates = { title: t, content: c }

      // Always save locally first (instant, offline-safe)
      await saveDocumentLocally({
        id: documentId,
        title: t,
        content: c,
        owner_id: '',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }, isOnline)

      if (!isOnline) {
        await queueForSync(documentId, updates)
        if (isMounted.current) setStatus('offline')
        return
      }

      if (isMounted.current) setStatus('saving')

      try {
        await updateDocument(documentId, updates)
        if (isMounted.current) {
          setStatus('saved')
          setLastSaved(new Date())
          // Reset to idle after 2s
          setTimeout(() => {
            if (isMounted.current) setStatus('idle')
          }, 2000)
        }
      } catch {
        // Fallback to offline queue
        await queueForSync(documentId, updates)
        if (isMounted.current) setStatus('error')
      }
    },
    [documentId, enabled, isOnline]
  )

  // Trigger save when debounced values change
  useEffect(() => {
    if (!enabled) return
    save(debouncedTitle, debouncedContent)
  }, [debouncedTitle, debouncedContent, save, enabled])

  const forceSave = useCallback(async () => {
    await save(title, content)
  }, [save, title, content])

  return { status, lastSaved, forceSave }
}
