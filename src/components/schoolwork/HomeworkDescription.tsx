import { createElement, type ReactNode } from 'react'

const FORMATTING_TAGS: Record<string, string> = {
  p: 'p',
  strong: 'strong',
  b: 'b',
  em: 'em',
  i: 'i',
  u: 'u',
  br: 'br',
  ul: 'ul',
  ol: 'ol',
  li: 'li',
  blockquote: 'blockquote',
  sub: 'sub',
  sup: 'sup',
}

const OMIT_TAGS = new Set([
  'script',
  'style',
  'iframe',
  'object',
  'embed',
  'svg',
  'math',
  'template',
])

function renderNode(node: Node, key: string): ReactNode {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent
  if (!(node instanceof Element)) return null

  const tag = node.tagName.toLowerCase()
  if (OMIT_TAGS.has(tag)) return null

  const children = [...node.childNodes].map((child, index) => renderNode(child, `${key}-${index}`))
  const safeTag = FORMATTING_TAGS[tag]
  return safeTag ? createElement(safeTag, { key }, ...children) : children
}

export function HomeworkDescription({ html }: { html: string }) {
  if (typeof document === 'undefined') return <div className="homework-description">{html}</div>

  const template = document.createElement('template')
  template.innerHTML = html

  return (
    <div className="homework-description">
      {[...template.content.childNodes].map((node, index) => renderNode(node, `homework-${index}`))}
    </div>
  )
}
