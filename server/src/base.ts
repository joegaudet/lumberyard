// The <base href> of a served page, so its relative assets and links resolve. The tag goes in as
// the first child of <head>, and no other character of the page changes. A page that has a base
// with an href keeps it.
import { parse } from 'parse5'
import type { DefaultTreeAdapterTypes } from 'parse5'
import { attr, findElement } from './page-text.ts'

const escapeAttr = (value: string) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;')

export function withBase(html: string, href: string): string {
  const document = parse(html, { sourceCodeLocationInfo: true })
  if (findElement(document, e => e.tagName === 'base' && attr(e, 'href') !== undefined)) return html
  // After the <head> tag. With no <head> tag, the parser makes the head at the first head
  // element, so the base goes after the <html> tag, else after the doctype, else first.
  const head = findElement(document, e => e.tagName === 'head')
  const root = findElement(document, e => e.tagName === 'html')
  const doctype = document.childNodes.find(
    (n): n is DefaultTreeAdapterTypes.DocumentType => n.nodeName === '#documentType',
  )
  const at =
    head?.sourceCodeLocation?.startTag?.endOffset ??
    root?.sourceCodeLocation?.startTag?.endOffset ??
    doctype?.sourceCodeLocation?.endOffset ??
    0
  return `${html.slice(0, at)}<base href="${escapeAttr(href)}">${html.slice(at)}`
}
