const { boundaries } = require("../verification/mutation/trial")
const generate = require("../verification/mutation/operators")
const { cases } = require("../verification/mutation/wide")

async function main() {
  const tree = process.env.TREE
  const listed = await cases(tree)
  const files = new Set(listed.map(e => e.file))
  const spans = []
  const extra = await boundaries((file, ast, source) => {
    if (!files.has(file)) return []
    const modifiers = ast.nodes.flatMap(c => c.nodes || [])
      .filter(node => node.nodeType === "ModifierDefinition")
    return modifiers.flatMap(node => {
      const [from, length] = node.src.split(":").map(Number)
      spans.push({ file, from, to: from + length })
      const asFunction = { ...node, nodeType: "FunctionDefinition" }
      return generate(file, { ...ast, nodes: [asFunction] }, source)
    })
  })
  const inside = e => spans.some(s => e.file === s.file && e.offset >= s.from && e.offset < s.to)
  console.log(tree, { modifiers: spans.length, listed: listed.filter(inside).length, extra: extra.length })
}

main().catch(error => {
  console.error(error)
  process.exitCode = 1
})
