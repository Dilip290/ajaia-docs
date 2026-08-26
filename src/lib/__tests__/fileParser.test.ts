import { describe, it, expect } from 'vitest'
import { validateFile, getTitleFromFilename, FileValidationError } from '@/lib/fileParser'

describe('fileParser', () => {
  describe('getTitleFromFilename', () => {
    it('strips extension from filename', () => {
      expect(getTitleFromFilename('Project Plan.md')).toBe('Project Plan')
      expect(getTitleFromFilename('notes.txt')).toBe('notes')
      expect(getTitleFromFilename('document.v2.docx')).toBe('document.v2')
    })

    it('handles filenames without extension or whitespace', () => {
      expect(getTitleFromFilename('Untitled')).toBe('Untitled')
      expect(getTitleFromFilename('   ')).toBe('Imported Document')
    })
  })

  describe('validateFile', () => {
    it('accepts valid .txt file', () => {
      const file = new File(['hello world'], 'notes.txt', { type: 'text/plain' })
      expect(() => validateFile(file)).not.toThrow()
    })

    it('accepts valid .md file', () => {
      const file = new File(['# Heading'], 'readme.md', { type: 'text/markdown' })
      expect(() => validateFile(file)).not.toThrow()
    })

    it('accepts valid .docx file', () => {
      const file = new File(['docx content'], 'proposal.docx', {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      })
      expect(() => validateFile(file)).not.toThrow()
    })

    it('rejects unsupported extensions like .exe, .pdf, .json', () => {
      const exeFile = new File(['binary'], 'virus.exe', { type: 'application/x-msdownload' })
      expect(() => validateFile(exeFile)).toThrow(FileValidationError)
      expect(() => validateFile(exeFile)).toThrow(/Unsupported file type/)

      const pdfFile = new File(['pdf'], 'report.pdf', { type: 'application/pdf' })
      expect(() => validateFile(pdfFile)).toThrow(FileValidationError)
    })

    it('rejects files larger than 5MB', () => {
      // 6MB dummy file
      const largeContent = new Uint8Array(6 * 1024 * 1024)
      const largeFile = new File([largeContent], 'large.txt', { type: 'text/plain' })
      expect(() => validateFile(largeFile)).toThrow(FileValidationError)
      expect(() => validateFile(largeFile)).toThrow(/File is too large/)
    })
  })
})
