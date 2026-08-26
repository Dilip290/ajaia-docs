import type { Document, DocumentShare } from '@/types/supabase'

export type ShareInfo = { user_id: string; permission: 'editor' | 'viewer' }

/**
 * Check if a user can view a document.
 * Owner or any shared user can view.
 */
export function canViewDocument(
  userId: string,
  document: Document,
  shares: (string | ShareInfo)[] = []
): boolean {
  if (document.owner_id === userId) return true
  return shares.some((s) => (typeof s === 'string' ? s === userId : s.user_id === userId))
}

/**
 * Check if a user can edit a document.
 * Owner or shared users with 'editor' permission can edit.
 */
export function canEditDocument(
  userId: string,
  document: Document,
  shares: (string | ShareInfo)[] = []
): boolean {
  if (document.owner_id === userId) return true
  return shares.some((s) => {
    if (typeof s === 'string') return s === userId
    return s.user_id === userId && s.permission === 'editor'
  })
}

/**
 * Check if a user can share a document.
 * Only the owner can share.
 */
export function canShareDocument(userId: string, document: Document): boolean {
  return document.owner_id === userId
}

/**
 * Check if a user can delete a document.
 * Only the owner can delete.
 */
export function canDeleteDocument(userId: string, document: Document): boolean {
  return document.owner_id === userId
}

/**
 * Check if a user can rename a document.
 * Owner or editors can rename.
 */
export function canRenameDocument(
  userId: string,
  document: Document,
  shares: (string | ShareInfo)[] = []
): boolean {
  return canEditDocument(userId, document, shares)
}

/**
 * Get the display role of a user for a document.
 */
export function getUserRole(
  userId: string,
  document: Document,
  shares: (string | ShareInfo)[] = []
): 'owner' | 'editor' | 'viewer' | 'none' {
  if (document.owner_id === userId) return 'owner'
  const matchingShare = shares.find((s) => (typeof s === 'string' ? s === userId : s.user_id === userId))
  if (matchingShare) {
    if (typeof matchingShare === 'string') return 'editor'
    return matchingShare.permission
  }
  return 'none'
}
