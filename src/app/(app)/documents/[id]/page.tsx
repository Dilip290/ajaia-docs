'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { getCurrentUser } from '@/lib/auth'
import { getDocument, getDocumentShares, createDocument, updateDocument } from '@/lib/documents'
import { getDocumentLocally, saveDocumentLocally } from '@/lib/offline/indexeddb'
import { useAutosave } from '@/hooks/useAutosave'
import { canShareDocument, canEditDocument, getUserRole } from '@/lib/permissions'
import { exportAsMarkdown, exportAsPlainText, exportAsPrintPdf, htmlToPlainText } from '@/lib/export'
import TiptapEditor from '@/components/editor/TiptapEditor'
import ShareModal from '@/components/ShareModal'
import type { Document, Profile, DocumentShare } from '@/types/supabase'
import { toast } from 'sonner'
import {
  ArrowLeft, Share2, CheckCircle2, Loader2, WifiOff, AlertCircle, Pencil, Check, X,
  Download, Copy, Printer, FileText, ChevronDown, Lock
} from 'lucide-react'

// ─── Save status badge ────────────────────────────────────────────────────────
function SaveStatusBadge({ status }: { status: string }) {
  const configs = {
    idle: null,
    saving: { icon: <Loader2 size={13} className="animate-spin" />, text: 'Saving...', className: 'text-slate-400' },
    saved: { icon: <CheckCircle2 size={13} />, text: 'Saved', className: 'text-emerald-600' },
    offline: { icon: <WifiOff size={13} />, text: 'Offline — saved locally', className: 'text-amber-600' },
    error: { icon: <AlertCircle size={13} />, text: 'Save failed', className: 'text-red-500' },
  } as const

  const config = configs[status as keyof typeof configs]
  if (!config) return null

  return (
    <span className={`flex items-center gap-1 text-xs font-medium ${config.className}`}>
      {config.icon}
      {config.text}
    </span>
  )
}

// ─── Inline title editor ──────────────────────────────────────────────────────
function TitleEditor({
  value,
  onChange,
  disabled,
}: {
  value: string
  onChange: (v: string) => void
  disabled?: boolean
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => { setDraft(value) }, [value])

  function startEdit() {
    if (disabled) return
    setEditing(true)
    setTimeout(() => inputRef.current?.select(), 10)
  }

  function commit() {
    const trimmed = draft.trim()
    if (!trimmed) {
      setDraft(value)
      setEditing(false)
      toast.error('Title cannot be empty.')
      return
    }
    onChange(trimmed)
    setEditing(false)
  }

  function cancel() {
    setDraft(value)
    setEditing(false)
  }

  if (editing) {
    return (
      <div className="flex items-center gap-1">
        <input
          ref={inputRef}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit()
            if (e.key === 'Escape') cancel()
          }}
          className="text-lg font-semibold text-slate-800 bg-transparent border-b-2 border-blue-500 outline-none px-1 max-w-xs"
          maxLength={200}
        />
        <button onClick={commit} className="p-1 text-emerald-600 hover:bg-emerald-50 rounded"><Check size={15} /></button>
        <button onClick={cancel} className="p-1 text-slate-400 hover:bg-slate-100 rounded"><X size={15} /></button>
      </div>
    )
  }

  return (
    <button
      onClick={startEdit}
      disabled={disabled}
      className={`group flex items-center gap-1.5 text-lg font-semibold text-slate-800 hover:text-slate-900 max-w-xs truncate ${disabled ? 'cursor-default' : ''}`}
      title={disabled ? 'View only' : 'Click to rename'}
    >
      <span className="truncate">{value}</span>
      {!disabled && <Pencil size={13} className="text-slate-400 opacity-0 group-hover:opacity-100 flex-shrink-0 transition" />}
    </button>
  )
}

// ─── Main Editor Page ─────────────────────────────────────────────────────────
export default function DocumentPage() {
  const router = useRouter()
  const routeParams = useParams()
  const id = typeof routeParams?.id === 'string' ? routeParams.id : Array.isArray(routeParams?.id) ? routeParams.id[0] : ''

  const [document, setDocument] = useState<Document | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [shares, setShares] = useState<DocumentShare[]>([])
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  const [duplicating, setDuplicating] = useState(false)

  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')

  const isEditable = document && profile ? canEditDocument(profile.id, document, shares) : true

  const { status: saveStatus } = useAutosave({
    documentId: id,
    title,
    content,
    enabled: !!document && !loading && isEditable,
  })

  // Calculate live stats
  const plainText = htmlToPlainText(content)
  const wordCount = plainText.trim() ? plainText.trim().split(/\s+/).length : 0
  const charCount = plainText.length
  const readingTimeMin = Math.max(1, Math.ceil(wordCount / 200))

  // Load document
  useEffect(() => {
    async function load() {
      try {
        const user = await getCurrentUser()
        if (!user) { router.push('/login'); return }

        setProfile(user)

        // Try server first, fall back to IndexedDB for offline
        let doc: Document | null = null
        try {
          doc = await getDocument(id)
        } catch {
          const local = await getDocumentLocally(id)
          if (local) {
            doc = local as Document
            toast.info('Offline — showing cached version.')
          }
        }

        if (!doc) {
          const local = await getDocumentLocally(id)
          if (local) {
            doc = local as Document
          } else {
            setNotFound(true)
            setLoading(false)
            return
          }
        }

        // Load document shares for permission checking
        try {
          const sharesData = await getDocumentShares(id)
          setShares(sharesData)
        } catch {
          // Ignore
        }

        await saveDocumentLocally(doc)

        setDocument(doc)
        setTitle(doc.title)
        setContent(doc.content)
      } catch (err) {
        toast.error('Failed to load document.')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [id, router])

  const handleTitleChange = useCallback((newTitle: string) => {
    setTitle(newTitle)
    setDocument((prev) => prev ? { ...prev, title: newTitle } : prev)
  }, [])

  const handleContentChange = useCallback((html: string) => {
    setContent(html)
  }, [])

  async function handleDuplicate() {
    if (!profile || !document) return
    setDuplicating(true)
    try {
      const copy = await createDocument(profile.id)
      await updateDocument(copy.id, {
        title: `${title} (Copy)`,
        content,
      })
      toast.success('Document duplicated!')
      router.push(`/documents/${copy.id}`)
    } catch {
      toast.error('Failed to duplicate document.')
      setDuplicating(false)
    }
  }

  const isOwner = document && profile ? document.owner_id === profile.id : false

  if (loading) {
    return (
      <div className="h-screen flex flex-col">
        <div className="border-b border-slate-200 bg-white px-4 py-3 flex items-center gap-3">
          <div className="w-8 h-8 bg-slate-100 rounded animate-pulse" />
          <div className="h-5 bg-slate-100 rounded w-48 animate-pulse" />
        </div>
        <div className="border-b border-slate-200 bg-white px-4 py-2">
          <div className="flex gap-2">
            {[1,2,3,4,5,6,7].map((i) => (
              <div key={i} className="w-7 h-7 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
        </div>
        <div className="flex-1 max-w-4xl mx-auto w-full px-8 py-12">
          <div className="space-y-3">
            <div className="h-6 bg-slate-100 rounded w-3/4 animate-pulse" />
            <div className="h-4 bg-slate-100 rounded w-full animate-pulse" />
            <div className="h-4 bg-slate-100 rounded w-5/6 animate-pulse" />
          </div>
        </div>
      </div>
    )
  }

  if (notFound) {
    return (
      <div className="h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="text-4xl mb-4">📄</p>
          <h2 className="text-xl font-semibold text-slate-800 mb-2">Document not found</h2>
          <p className="text-slate-500 mb-4">This document doesn't exist or you don't have access.</p>
          <Link href="/dashboard" className="text-blue-600 hover:text-blue-700 font-medium text-sm">
            ← Back to dashboard
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="h-screen flex flex-col bg-white overflow-hidden">
      {/* Top bar */}
      <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-b border-slate-200 bg-white z-20">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/dashboard"
            className="flex items-center gap-1.5 text-slate-500 hover:text-slate-700 text-sm transition flex-shrink-0"
          >
            <ArrowLeft size={16} />
            <span className="hidden sm:inline">Back</span>
          </Link>

          <TitleEditor
            value={title}
            onChange={handleTitleChange}
            disabled={!document || !isEditable}
          />

          {!isEditable && (
            <span className="flex items-center gap-1 text-xs text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full flex-shrink-0">
              <Lock size={11} />
              Read Only
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          {isEditable && <SaveStatusBadge status={saveStatus} />}

          {/* Export Dropdown */}
          <div className="relative">
            <button
              onClick={() => setExportOpen(!exportOpen)}
              className="flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-800 hover:bg-slate-100 px-2.5 py-1.5 rounded-lg border border-slate-200 transition"
              title="Export document"
            >
              <Download size={13} />
              <span className="hidden sm:inline">Export</span>
              <ChevronDown size={12} />
            </button>

            {exportOpen && (
              <div
                className="absolute right-0 mt-1 w-44 bg-white rounded-xl shadow-lg border border-slate-200 py-1 z-30"
                onClick={() => setExportOpen(false)}
              >
                <button
                  onClick={() => exportAsMarkdown(title, content)}
                  className="w-full text-left px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                >
                  <FileText size={13} className="text-blue-600" />
                  Markdown (.md)
                </button>
                <button
                  onClick={() => exportAsPlainText(title, content)}
                  className="w-full text-left px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                >
                  <FileText size={13} className="text-slate-500" />
                  Plain Text (.txt)
                </button>
                <button
                  onClick={() => exportAsPrintPdf()}
                  className="w-full text-left px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2 border-t border-slate-100"
                >
                  <Printer size={13} className="text-emerald-600" />
                  Print / Save as PDF
                </button>
              </div>
            )}
          </div>

          {/* Duplicate Button */}
          <button
            onClick={handleDuplicate}
            disabled={duplicating}
            className="flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-800 hover:bg-slate-100 px-2.5 py-1.5 rounded-lg border border-slate-200 transition"
            title="Duplicate document"
          >
            {duplicating ? <Loader2 size={13} className="animate-spin" /> : <Copy size={13} />}
            <span className="hidden sm:inline">Duplicate</span>
          </button>

          {/* Share Button (Owner only) */}
          {isOwner && (
            <button
              onClick={() => setShareOpen(true)}
              className="flex items-center gap-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 px-3 py-1.5 rounded-lg transition"
            >
              <Share2 size={13} />
              <span>Share</span>
            </button>
          )}
        </div>
      </div>

      {/* Editor Canvas */}
      <div className="flex-1 overflow-hidden flex flex-col">
        {document && (
          <TiptapEditor
            content={content}
            onChange={handleContentChange}
            editable={isEditable}
          />
        )}
      </div>

      {/* Document Live Stats Footer */}
      <div className="px-4 py-1.5 border-t border-slate-100 bg-slate-50 text-[11px] text-slate-400 flex items-center justify-between z-10">
        <div className="flex items-center gap-3">
          <span>{wordCount} words</span>
          <span>•</span>
          <span>{charCount} characters</span>
          <span>•</span>
          <span>~{readingTimeMin} min read</span>
        </div>
        <div>
          <span>{isEditable ? 'Editing mode' : 'Viewing mode'}</span>
        </div>
      </div>

      {/* Share Modal */}
      {shareOpen && document && profile && (
        <ShareModal
          document={document}
          currentUserId={profile.id}
          onClose={() => setShareOpen(false)}
        />
      )}
    </div>
  )
}
