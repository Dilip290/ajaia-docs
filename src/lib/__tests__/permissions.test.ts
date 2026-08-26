import { describe, it, expect } from 'vitest'
import {
  canViewDocument,
  canEditDocument,
  canShareDocument,
  canDeleteDocument,
  canRenameDocument,
  getUserRole,
} from '@/lib/permissions'
import type { Document } from '@/types/supabase'

const OWNER_ID = 'user-owner-123'
const SHARED_EDITOR_ID = 'user-shared-456'
const SHARED_VIEWER_ID = 'user-viewer-789'
const UNRELATED_ID = 'user-unrelated-000'

const mockDocument: Document = {
  id: 'doc-1',
  title: 'Test Document',
  content: '<p>Hello</p>',
  owner_id: OWNER_ID,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
}

const mockShares = [
  { user_id: SHARED_EDITOR_ID, permission: 'editor' as const },
  { user_id: SHARED_VIEWER_ID, permission: 'viewer' as const },
]

describe('permissions', () => {
  describe('canViewDocument', () => {
    it('owner can view their own document', () => {
      expect(canViewDocument(OWNER_ID, mockDocument, [])).toBe(true)
    })

    it('shared editor can view a document', () => {
      expect(canViewDocument(SHARED_EDITOR_ID, mockDocument, mockShares)).toBe(true)
    })

    it('shared viewer can view a document', () => {
      expect(canViewDocument(SHARED_VIEWER_ID, mockDocument, mockShares)).toBe(true)
    })

    it('unrelated user cannot view a document', () => {
      expect(canViewDocument(UNRELATED_ID, mockDocument, mockShares)).toBe(false)
    })
  })

  describe('canEditDocument', () => {
    it('owner can edit their own document', () => {
      expect(canEditDocument(OWNER_ID, mockDocument, [])).toBe(true)
    })

    it('shared editor can edit a document', () => {
      expect(canEditDocument(SHARED_EDITOR_ID, mockDocument, mockShares)).toBe(true)
    })

    it('shared viewer CANNOT edit a document', () => {
      expect(canEditDocument(SHARED_VIEWER_ID, mockDocument, mockShares)).toBe(false)
    })

    it('unrelated user cannot edit a document', () => {
      expect(canEditDocument(UNRELATED_ID, mockDocument, mockShares)).toBe(false)
    })
  })

  describe('canShareDocument', () => {
    it('owner can share their document', () => {
      expect(canShareDocument(OWNER_ID, mockDocument)).toBe(true)
    })

    it('shared user cannot share the document', () => {
      expect(canShareDocument(SHARED_EDITOR_ID, mockDocument)).toBe(false)
    })

    it('unrelated user cannot share the document', () => {
      expect(canShareDocument(UNRELATED_ID, mockDocument)).toBe(false)
    })
  })

  describe('canDeleteDocument', () => {
    it('owner can delete their document', () => {
      expect(canDeleteDocument(OWNER_ID, mockDocument)).toBe(true)
    })

    it('shared user cannot delete the document', () => {
      expect(canDeleteDocument(SHARED_EDITOR_ID, mockDocument)).toBe(false)
    })

    it('unrelated user cannot delete the document', () => {
      expect(canDeleteDocument(UNRELATED_ID, mockDocument)).toBe(false)
    })
  })

  describe('getUserRole', () => {
    it('returns owner role for document owner', () => {
      expect(getUserRole(OWNER_ID, mockDocument, mockShares)).toBe('owner')
    })

    it('returns editor role for shared editor', () => {
      expect(getUserRole(SHARED_EDITOR_ID, mockDocument, mockShares)).toBe('editor')
    })

    it('returns viewer role for shared viewer', () => {
      expect(getUserRole(SHARED_VIEWER_ID, mockDocument, mockShares)).toBe('viewer')
    })

    it('returns none for unrelated user', () => {
      expect(getUserRole(UNRELATED_ID, mockDocument, mockShares)).toBe('none')
    })
  })
})
