import DOMPurify from 'isomorphic-dompurify'
import { marked } from 'marked'

const MAX_FILE_SIZE = 5 * 1024 * 1024 // 5 MB
const ALLOWED_EXTENSIONS = ['.txt', '.md', '.docx']
const ALLOWED_MIME_TYPES = [
  'text/plain',
  'text/markdown',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
]

export interface ParseResult {
  title: string
  htmlContent: string
}

export class FileValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'FileValidationError'
  }
}

/**
 * Validate a file before parsing.
 */
export function validateFile(file: File): void {
  if (file.size > MAX_FILE_SIZE) {
    throw new FileValidationError(
      `File is too large. Maximum size is 5 MB. Your file is ${(file.size / 1024 / 1024).toFixed(1)} MB.`
    )
  }

  const ext = '.' + file.name.split('.').pop()?.toLowerCase()
  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    throw new FileValidationError(
      `Unsupported file type: ${ext || 'unknown'}. Please upload a .txt, .md, or .docx file.`
    )
  }
}

/**
 * Get the title from a filename (strip extension).
 */
export function getTitleFromFilename(filename: string): string {
  return filename.replace(/\.[^/.]+$/, '').trim() || 'Imported Document'
}

/**
 * Parse a .txt file into plain HTML paragraphs.
 */
async function parseTxt(file: File): Promise<string> {
  const text = await file.text()
  // Convert line breaks to paragraphs
  const paragraphs = text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${p.replace(/\n/g, '<br>')}</p>`)
  return paragraphs.join('') || '<p></p>'
}

/**
 * Parse a .md file into HTML using marked.
 */
async function parseMd(file: File): Promise<string> {
  const text = await file.text()
  const html = await marked.parse(text, { async: true })
  // Sanitize output
  return typeof window !== 'undefined'
    ? DOMPurify.sanitize(html)
    : html
}

/**
 * Parse a .docx file into HTML using mammoth.
 */
async function parseDocx(file: File): Promise<string> {
  // Dynamically import mammoth (large lib, only load when needed)
  const mammoth = await import('mammoth')
  const arrayBuffer = await file.arrayBuffer()
  const result = await mammoth.convertToHtml({ arrayBuffer })
  const html = result.value
  // Sanitize output
  return typeof window !== 'undefined'
    ? DOMPurify.sanitize(html)
    : html
}

/**
 * Parse a file and return title + HTML content ready for Tiptap.
 */
export async function parseFile(file: File): Promise<ParseResult> {
  validateFile(file)

  const ext = '.' + file.name.split('.').pop()?.toLowerCase()
  const title = getTitleFromFilename(file.name)

  let htmlContent: string
  switch (ext) {
    case '.txt':
      htmlContent = await parseTxt(file)
      break
    case '.md':
      htmlContent = await parseMd(file)
      break
    case '.docx':
      htmlContent = await parseDocx(file)
      break
    default:
      throw new FileValidationError(`Unsupported file type: ${ext}`)
  }

  return { title, htmlContent }
}
