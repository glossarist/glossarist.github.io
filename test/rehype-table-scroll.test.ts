import { describe, it, expect } from 'vitest'
import rehypeTableScroll from '../scripts/rehype-table-scroll.mjs'

type HastNode = {
  type: string
  tagName?: string
  properties?: { className?: string[]; [key: string]: unknown }
  children?: HastNode[]
}

function treeWith(children: HastNode[]): HastNode {
  return { type: 'root', children }
}

const table = {
  type: 'element',
  tagName: 'table',
  properties: {},
  children: [],
}

describe('rehypeTableScroll', () => {
  it('wraps a top-level table in div.table-scroll', () => {
    const tree = treeWith([{ type: 'element', tagName: 'p', properties: {}, children: [] }, table])
    rehypeTableScroll()(tree)
    const wrap = tree.children[1]
    expect(wrap.tagName).toBe('div')
    expect(wrap.properties.className).toEqual(['table-scroll'])
    expect(wrap.children[0].tagName).toBe('table')
  })

  it('wraps a table nested inside another element', () => {
    const inner = { type: 'element', tagName: 'section', properties: {}, children: [table] }
    const tree = treeWith([inner])
    rehypeTableScroll()(tree)
    expect(inner.children[0].tagName).toBe('div')
    expect(inner.children[0].properties.className).toEqual(['table-scroll'])
    expect(inner.children[0].children[0].tagName).toBe('table')
  })

  it('leaves non-table trees untouched', () => {
    const tree = treeWith([{ type: 'element', tagName: 'p', properties: {}, children: [] }])
    rehypeTableScroll()(tree)
    expect(tree.children[0].tagName).toBe('p')
  })
})
