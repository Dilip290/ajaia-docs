'use client'

import { useState, useEffect } from 'react'
import { getDocumentShares, shareDocument, removeDocumentShare, getAllProfiles } from '@/lib/documents'
import { getCurrentUser } from '@/lib/auth'
import type { Document, Profile, DocumentShare } from '@/types/supabase'
import { toast } from 'sonner'
import { X, UserPlus, Trash2, Crown, Edit3, Eye, Loader2 } from 'lucide-react'

interface ShareWithUser extends DocumentShare {
  user: Profile
}

interface ShareModalProps {
  document: Document
  currentUserId: string
  onClose: () => void
}

export default function ShareModal({ document, currentUserId, onClose }: ShareModalProps) {
  const [shares, setShares] = useState<ShareWithUser[]>([])
  const [ownerProfile, setOwnerProfile] = useState<Profile | null>(null)
  const [emailInput, setEmailInput] = useState('')
  const [permissionInput, setPermissionInput] = useState<'editor' | 'viewer'>('editor')
  const [loading, setLoading] = useState(true)
  const [sharing, setSharing] = useState(false)
  const [removingId, setRemovingId] = useState<string | null>(null)

  useEffect(() => {
    async function load() {
      try {
        const [sharesData, allProfiles] = await Promise.all([
          getDocumentShares(document.id),
          getAllProfiles(),
        ])
        setShares(sharesData)
        const owner = allProfiles.find((p) => p.id === document.owner_id) || null
        setOwnerProfile(owner)
      } catch {
        toast.error('Failed to load sharing info.')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [document.id, document.owner_id])

  async function handleShare(e: React.FormEvent) {
    e.preventDefault()
    const email = emailInput.trim().toLowerCase()
    if (!email) return

    // Prevent sharing with yourself
    const currentUser = await getCurrentUser()
    if (currentUser?.email?.toLowerCase() === email) {
      toast.error("You can't share a document with yourself.")
      return
    }

    setSharing(true)
    try {
      const newShare = await shareDocument(document.id, email, permissionInput)
      setShares((prev) => {
        const filtered = prev.filter((s) => s.user_id !== newShare.user_id)
        return [...filtered, newShare]
      })
      setEmailInput('')
      toast.success(`Document shared with ${email} as ${permissionInput === 'editor' ? 'Editor' : 'Viewer'}.`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to share document.')
    } finally {
      setSharing(false)
    }
  }

  async function handleRemove(share: ShareWithUser) {
    setRemovingId(share.id)
    try {
      await removeDocumentShare(document.id, share.user_id)
      setShares((prev) => prev.filter((s) => s.id !== share.id))
      toast.success(`Removed access for ${share.user.full_name ?? share.user.email}.`)
    } catch {
      toast.error('Failed to remove access.')
    } finally {
      setRemovingId(null)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-md">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-100">
          <div>
            <h2 className="text-base font-semibold text-slate-800">Share document</h2>
            <p className="text-xs text-slate-500 mt-0.5 truncate max-w-xs">{document.title}</p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div className="p-5">
          {/* Add people form */}
          <form onSubmit={handleShare} className="flex flex-col gap-2 mb-5">
            <div className="flex gap-2">
              <input
                type="email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="Enter email address"
                className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                disabled={sharing}
              />
              <select
                value={permissionInput}
                onChange={(e) => setPermissionInput(e.target.value as 'editor' | 'viewer')}
                className="px-2 py-2 rounded-lg border border-slate-300 text-xs text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                disabled={sharing}
              >
                <option value="editor">Can edit</option>
                <option value="viewer">Can view</option>
              </select>
              <button
                type="submit"
                disabled={sharing || !emailInput.trim()}
                className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-medium px-3 py-2 rounded-lg transition"
              >
                {sharing ? <Loader2 size={14} className="animate-spin" /> : <UserPlus size={14} />}
                {sharing ? '' : 'Share'}
              </button>
            </div>
          </form>

          {/* People with access */}
          <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">
            People with access
          </h3>

          {loading ? (
            <div className="space-y-2">
              {[1, 2].map((i) => (
                <div key={i} className="flex items-center gap-3 p-2 animate-pulse">
                  <div className="w-8 h-8 bg-slate-100 rounded-full" />
                  <div className="flex-1">
                    <div className="h-3 bg-slate-100 rounded w-32 mb-1" />
                    <div className="h-2 bg-slate-100 rounded w-24" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-1 max-h-56 overflow-y-auto">
              {/* Owner */}
              {ownerProfile && (
                <div className="flex items-center gap-3 p-2 rounded-lg">
                  <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 text-sm font-semibold flex-shrink-0">
                    {(ownerProfile.full_name ?? ownerProfile.email)[0].toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-800 truncate">
                      {ownerProfile.full_name ?? ownerProfile.email}
                      {ownerProfile.id === currentUserId && (
                        <span className="text-slate-400 font-normal ml-1">(you)</span>
                      )}
                    </p>
                    <p className="text-xs text-slate-400 truncate">{ownerProfile.email}</p>
                  </div>
                  <span className="flex items-center gap-1 text-xs text-amber-600 bg-amber-50 px-2 py-1 rounded-full font-medium">
                    <Crown size={11} />
                    Owner
                  </span>
                </div>
              )}

              {/* Shared users */}
              {shares.map((share) => (
                <div key={share.id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-slate-50">
                  <div className="w-8 h-8 rounded-full bg-violet-100 flex items-center justify-center text-violet-700 text-sm font-semibold flex-shrink-0">
                    {(share.user.full_name ?? share.user.email)[0].toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-800 truncate">
                      {share.user.full_name ?? share.user.email}
                    </p>
                    <p className="text-xs text-slate-400 truncate">{share.user.email}</p>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <span className="flex items-center gap-1 text-xs text-slate-600 bg-slate-100 px-2 py-1 rounded-full font-medium">
                      {share.permission === 'editor' ? (
                        <>
                          <Edit3 size={10} className="text-blue-600" />
                          Can edit
                        </>
                      ) : (
                        <>
                          <Eye size={10} className="text-slate-500" />
                          Can view
                        </>
                      )}
                    </span>
                    <button
                      onClick={() => handleRemove(share)}
                      disabled={removingId === share.id}
                      className="p-1 rounded text-slate-400 hover:text-red-500 hover:bg-red-50 transition"
                      title="Remove access"
                    >
                      {removingId === share.id
                        ? <Loader2 size={13} className="animate-spin" />
                        : <Trash2 size={13} />
                      }
                    </button>
                  </div>
                </div>
              ))}

              {shares.length === 0 && !loading && (
                <p className="text-xs text-slate-400 text-center py-3">
                  Only you have access. Share to collaborate.
                </p>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-100 bg-slate-50 rounded-b-2xl">
          <p className="text-xs text-slate-400">
            Editors can modify content. Viewers have read-only access.
          </p>
        </div>
      </div>
    </div>
  )
}
