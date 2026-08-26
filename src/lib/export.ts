/**
 * Document export utilities for Markdown, Plain Text, and Printable PDF.
 */

export function htmlToPlainText(html: string): string {
  if (typeof window === 'undefined') return ''
  const temp = document.createElement('div')
  temp.innerHTML = html
  return temp.textContent || temp.innerText || ''
}

export function htmlToMarkdown(html: string): string {
  if (typeof window === 'undefined') return ''
  const temp = document.createElement('div')
  temp.innerHTML = html

  let md = ''
  temp.childNodes.forEach((node) => {
    if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as HTMLElement
      const tag = el.tagName.toLowerCase()
      const text = el.innerText.trim()

      if (tag === 'h1') md += `# ${text}\n\n`
      else if (tag === 'h2') md += `## ${text}\n\n`
      else if (tag === 'h3') md += `### ${text}\n\n`
      else if (tag === 'ul') {
        el.querySelectorAll('li').forEach((li) => {
          md += `- ${li.innerText.trim()}\n`
        })
        md += '\n'
      } else if (tag === 'ol') {
        el.querySelectorAll('li').forEach((li, idx) => {
          md += `${idx + 1}. ${li.innerText.trim()}\n`
        })
        md += '\n'
      } else if (tag === 'hr') {
        md += `---\n\n`
      } else if (tag === 'p') {
        if (text) md += `${text}\n\n`
      } else {
        if (text) md += `${text}\n\n`
      }
    }
  })

  return md.trim()
}

export function downloadFile(content: string, filename: string, type: string) {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export function exportAsMarkdown(title: string, htmlContent: string) {
  const md = htmlToMarkdown(htmlContent)
  const filename = `${title.replace(/[^a-z0-9_-]/gi, '_').toLowerCase() || 'document'}.md`
  downloadFile(md, filename, 'text/markdown;charset=utf-8;')
}

export function exportAsPlainText(title: string, htmlContent: string) {
  const text = htmlToPlainText(htmlContent)
  const filename = `${title.replace(/[^a-z0-9_-]/gi, '_').toLowerCase() || 'document'}.txt`
  downloadFile(text, filename, 'text/plain;charset=utf-8;')
}

export function exportAsPrintPdf() {
  if (typeof window !== 'undefined') {
    window.print()
  }
}
