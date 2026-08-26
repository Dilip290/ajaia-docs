import { describe, it, expect, vi } from 'vitest'
import { getUserRole } from '@/lib/permissions'
import type { Document } from '@/types/supabase'

describe('document models and roles', () => {
  it('identifies owner role correctly', () => {
    const doc: Document = {
      id: 'doc-123',
      title: 'Roadmap',
      content: '<p>Content</p>',
      owner_id: 'user-1',
      created_at: '2026-08-26T00:00:00Z',
      updated_at: '2026-08-26T00:00:00Z',
    }

    expect(getUserRole('user-1', doc)).toBe('owner')
    expect(getUserRole('user-2', doc)).toBe('none')
  })
})
