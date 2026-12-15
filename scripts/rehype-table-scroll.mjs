/**
 * Rehype plugin: wrap every markdown table in a `.table-scroll` container so
 * wide reference tables (ontology annexes, matrices) scroll horizontally
 * instead of overflowing the prose column at any viewport width.
 */
function wrapTables(node) {
  if (!Array.isArray(node.children)) return
  for (let i = 0; i < node.children.length; i++) {
    const child = node.children[i]
    if (child.type === 'element' && child.tagName === 'table') {
      node.children[i] = {
        type: 'element',
        tagName: 'div',
        properties: { className: ['table-scroll'] },
        children: [child],
      }
    } else {
      wrapTables(child)
    }
  }
}

export default function rehypeTableScroll() {
  return (tree) => {
    wrapTables(tree)
  }
}
