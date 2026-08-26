'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { getCurrentUser, signOutUser } from '@/lib/auth'
import { createDocument, getMyDocuments, getSharedDocuments, deleteDocument, updateDocument } from '@/lib/documents'
import { parseFile, FileValidationError } from '@/lib/fileParser'
import { saveDocumentLocally } from '@/lib/offline/indexeddb'
import type { Document, Profile } from '@/types/supabase'
import { toast } from 'sonner'
import {
  Plus, Upload, FileText, LogOut, User, Trash2,
  Clock, ChevronRight, Share2, Search, Copy, Loader2
} from 'lucide-react'
import Link from 'next/link'

// ─── Skeleton ───────────────────────────────────────────────────────────────
function CardSkeleton() {
  return (
    <div className="animate-pulse bg-white rounded-xl border border-slate-200 p-4">
      <div className="h-4 bg-slate-200 rounded w-3/4 mb-2" />
      <div className="h-3 bg-slate-100 rounded w-1/3" />
    </div>
  )
}

// ─── Document Card ───────────────────────────────────────────────────────────
function DocumentCard({
  doc,
  ownerName,
  isOwned,
  onDelete,
  onDuplicate,
}: {
  doc: Document
  ownerName?: string
  isOwned: boolean
  onDelete?: (id: string) => void
  onDuplicate?: (doc: Document) => void
}) {
  const [deleting, setDeleting] = useState(false)
  const [duplicating, setDuplicating] = useState(false)
  const relativeTime = getRelativeTime(new Date(doc.updated_at))

  async function handleDelete(e: React.MouseEvent) {
    e.preventDefault()
    e.stopPropagation()
    if (!confirm(`Delete "${doc.title}"? This cannot be undone.`)) return
    setDeleting(true)
    try {
      await deleteDocument(doc.id)
      onDelete?.(doc.id)
      toast.success('Document deleted.')
    } catch {
      toast.error('Failed to delete document.')
      setDeleting(false)
    }
  }

  async function handleDuplicate(e: React.MouseEvent) {
    e.preventDefault()
    e.stopPropagation()
    if (!onDuplicate) return
    setDuplicating(true)
    try {
      await onDuplicate(doc)
    } finally {
      setDuplicating(false)
    }
  }

  return (
    <Link
      href={`/documents/${doc.id}`}
      className="group flex items-center gap-3 bg-white hover:bg-slate-50 rounded-xl border border-slate-200 hover:border-slate-300 p-4 transition shadow-sm hover:shadow"
    >
      <div className="flex-shrink-0 w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center text-blue-600">
        <FileText size={20} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-slate-800 truncate group-hover:text-blue-600 transition">{doc.title}</p>
        <div className="flex items-center gap-2 mt-1">
          <Clock size={11} className="text-slate-400 flex-shrink-0" />
          <p className="text-xs text-slate-400 truncate">
            {relativeTime}
            {!isOwned && ownerName && ` · by ${ownerName}`}
          </p>
          {!isOwned && (
            <span className="flex-shrink-0 flex items-center gap-1 text-[11px] font-medium text-violet-600 bg-violet-50 px-2 py-0.5 rounded-full">
              <Share2 size={10} />
              Shared
            </span>
          )}
        </div>
      </div>
      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition">
        {isOwned && (
          <button
            onClick={handleDuplicate}
            disabled={duplicating}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
            title="Duplicate document"
          >
            {duplicating ? <Loader2 size={14} className="animate-spin" /> : <Copy size={14} />}
          </button>
        )}
        {isOwned && (
          <button
            onClick={handleDelete}
            disabled={deleting}
            className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 transition"
            title="Delete document"
          >
            <Trash2 size={14} />
          </button>
        )}
        <ChevronRight size={16} className="text-slate-400" />
      </div>
    </Link>
  )
}

// ─── Helpers ─────────────────────────────────────────────────────────────────
function getRelativeTime(date: Date): string {
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffMin = Math.floor(diffMs / 60000)
  if (diffMin < 1) return 'Just now'
  if (diffMin < 60) return `${diffMin}m ago`
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) return `${diffHr}h ago`
  const diffDay = Math.floor(diffHr / 24)
  if (diffDay < 7) return `${diffDay}d ago`
  return date.toLocaleDateString()
}

// ─── Main Dashboard ───────────────────────────────────────────────────────────
export default function DashboardPage() {
  const router = useRouter()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [myDocs, setMyDocs] = useState<Document[]>([])
  const [sharedDocs, setSharedDocs] = useState<(Document & { owner: Profile })[]>([])
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [importing, setImporting] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  const loadData = useCallback(async () => {
    try {
      const user = await getCurrentUser()
      if (!user) { router.push('/login'); return }

      setProfile(user)

      const [mine, shared] = await Promise.all([
        getMyDocuments(user.id),
        getSharedDocuments(user.id),
      ])
      setMyDocs(mine)
      setSharedDocs(shared)

      // Cache docs locally for offline
      for (const doc of [...mine, ...shared]) {
        await saveDocumentLocally(doc)
      }
    } catch (err) {
      toast.error('Failed to load documents.')
    } finally {
      setLoading(false)
    }
  }, [router])

  useEffect(() => { loadData() }, [loadData])

  async function handleNewDocument() {
    if (!profile) return
    setCreating(true)
    try {
      const doc = await createDocument(profile.id)
      router.push(`/documents/${doc.id}`)
    } catch {
      toast.error('Failed to create document.')
      setCreating(false)
    }
  }

  async function handleDuplicateDocument(original: Document) {
    if (!profile) return
    try {
      const copy = await createDocument(profile.id)
      const updated = await updateDocument(copy.id, {
        title: `${original.title} (Copy)`,
        content: original.content,
      })
      setMyDocs((prev) => [updated, ...prev])
      toast.success(`"${original.title}" duplicated.`)
    } catch {
      toast.error('Failed to duplicate document.')
    }
  }

  async function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file || !profile) return
    e.target.value = ''

    setImporting(true)
    try {
      const { title, htmlContent } = await parseFile(file)
      const doc = await createDocument(profile.id)
      await updateDocument(doc.id, { title, content: htmlContent })
      toast.success(`"${title}" imported successfully.`)
      router.push(`/documents/${doc.id}`)
    } catch (err) {
      if (err instanceof FileValidationError) {
        toast.error(err.message)
      } else {
        toast.error('Failed to import file. Please try again.')
      }
      setImporting(false)
    }
  }

  async function handleLogout() {
    await signOutUser()
    router.push('/login')
  }

  const firstName = profile?.full_name?.split(' ')[0] ?? profile?.email?.split('@')[0] ?? 'there'
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'

  // Filtered documents
  const filteredMyDocs = myDocs.filter((d) => d.title.toLowerCase().includes(searchQuery.toLowerCase().trim()))
  const filteredSharedDocs = sharedDocs.filter((d) => d.title.toLowerCase().includes(searchQuery.toLowerCase().trim()))

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 bg-blue-600 rounded-md flex items-center justify-center">
              <span className="text-white font-bold text-sm">A</span>
            </div>
            <span className="font-semibold text-slate-800">Ajaia Docs</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 text-sm text-slate-600 bg-slate-100 rounded-lg px-3 py-1.5">
              <User size={14} />
              <span className="hidden sm:inline">{profile?.full_name ?? profile?.email}</span>
            </div>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-lg px-3 py-1.5 transition"
            >
              <LogOut size={14} />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main */}
      <main className="max-w-5xl mx-auto px-4 py-8">
        {/* Welcome */}
        <div className="mb-8 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">{greeting}, {firstName} 👋</h1>
            <p className="text-slate-500 mt-1">Create, edit, and share your documents.</p>
          </div>

          {/* Quick Search */}
          <div className="relative w-full md:w-72">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search documents..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg placeholder-slate-400 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-3 mb-10">
          <button
            onClick={handleNewDocument}
            disabled={creating || !profile}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed text-white font-medium px-4 py-2.5 rounded-lg text-sm transition shadow-sm hover:shadow"
          >
            {creating ? (
              <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
            ) : <Plus size={16} />}
            New Document
          </button>

          <label className={`flex items-center gap-2 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 font-medium px-4 py-2.5 rounded-lg text-sm transition cursor-pointer shadow-sm ${importing || !profile ? 'opacity-60 cursor-not-allowed' : ''}`}>
            {importing ? (
              <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
            ) : <Upload size={16} />}
            Import File
            <input
              type="file"
              accept=".txt,.md,.docx"
              onChange={handleImport}
              disabled={importing || !profile}
              className="hidden"
            />
          </label>
          <p className="hidden sm:flex items-center text-xs text-slate-400">.txt, .md, .docx · max 5 MB</p>
        </div>

        {/* My Documents */}
        <section className="mb-10">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wide">
              My Documents {myDocs.length > 0 && `(${filteredMyDocs.length})`}
            </h2>
          </div>

          {loading ? (
            <div className="grid gap-2">
              {[1, 2, 3].map((i) => <CardSkeleton key={i} />)}
            </div>
          ) : filteredMyDocs.length === 0 ? (
            <div className="text-center py-12 border-2 border-dashed border-slate-200 rounded-xl bg-white/50">
              <FileText size={32} className="mx-auto text-slate-300 mb-3" />
              <p className="text-slate-500 font-medium">
                {searchQuery ? `No documents matching "${searchQuery}"` : 'No documents yet'}
              </p>
              <p className="text-slate-400 text-sm mt-1">
                {searchQuery ? 'Try a different search keyword.' : 'Create your first document to get started.'}
              </p>
              {!searchQuery && (
                <button
                  onClick={handleNewDocument}
                  disabled={creating || !profile}
                  className="mt-4 inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-medium px-4 py-2 rounded-lg transition"
                >
                  <Plus size={15} /> New Document
                </button>
              )}
            </div>
          ) : (
            <div className="grid gap-2">
              {filteredMyDocs.map((doc) => (
                <DocumentCard
                  key={doc.id}
                  doc={doc}
                  isOwned
                  onDelete={(id) => setMyDocs((prev) => prev.filter((d) => d.id !== id))}
                  onDuplicate={handleDuplicateDocument}
                />
              ))}
            </div>
          )}
        </section>

        {/* Shared With Me */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wide">
              Shared With Me {sharedDocs.length > 0 && `(${filteredSharedDocs.length})`}
            </h2>
          </div>

          {loading ? (
            <div className="grid gap-2">
              {[1, 2].map((i) => <CardSkeleton key={i} />)}
            </div>
          ) : filteredSharedDocs.length === 0 ? (
            <div className="text-center py-10 border-2 border-dashed border-slate-200 rounded-xl bg-white/50">
              <Share2 size={28} className="mx-auto text-slate-300 mb-2" />
              <p className="text-slate-400 text-sm">
                {searchQuery ? `No shared documents matching "${searchQuery}"` : 'Nothing shared with you yet.'}
              </p>
            </div>
          ) : (
            <div className="grid gap-2">
              {filteredSharedDocs.map((doc) => (
                <DocumentCard
                  key={doc.id}
                  doc={doc}
                  ownerName={doc.owner?.full_name ?? doc.owner?.email}
                  isOwned={false}
                />
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  )
}
