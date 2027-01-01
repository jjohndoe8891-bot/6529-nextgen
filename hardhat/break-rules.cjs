// Break each of the four rules in both source trees, one at a time, and run both suites.
const { execSync } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const root = path.join(__dirname, '..')
const trees = ['smart-contracts', 'hardhat/smart-contracts']
const phases = (a, b) => `return (collectionPhases[_collectionID].${a}, collectionPhases[_collectionID].${b},`
const rules = {
  'ADM-04': ['NextGenCore.sol', (s) => {
    const i = s.indexOf('function burnToMint(')
    return s.slice(0, i) + once(s.slice(i), 'require(msg.sender == minterContract, "Caller is not the Minter Contract");', '')
  }],
  'COL-04': ['NextGenCore.sol', (s) => {
    const i = s.indexOf('function updateCollectionInfo(')
    return s.slice(0, i) + once(s.slice(i), ' && (collectionFreeze[_collectionID] == false)', '')
  }],
  'COL-06': ['MinterContract.sol', (s) => once(s, phases('allowlistStartTime', 'allowlistEndTime'), phases('allowlistEndTime', 'allowlistStartTime'))],
  'ART-08': ['RandomizerNXT.sol', (s) => {
    s = once(s, 'IXRandoms public randoms;', 'IXRandoms public randoms; IXRandoms private hashPool;')
    s = once(s, 'randoms = IXRandoms(_randoms);', 'randoms = IXRandoms(_randoms); hashPool = randoms;')
    return once(s, 'randoms.randomNumber(), randoms.randomWord()', 'hashPool.randomNumber(), hashPool.randomWord()')
  }],
}
function once(s, a, b) {
  if (!s.includes(a)) throw new Error('not found: ' + a)
  return s.replace(a, b)
}
function suite(script) {
  let out
  try { out = execSync('npm run ' + script, { cwd: path.join(root, 'hardhat'), encoding: 'utf8', stdio: 'pipe', maxBuffer: 1 << 28 }) } catch (e) { out = String(e.stdout) + String(e.stderr) }
  const n = (re) => (out.match(re) || [0, 0])[1]
  const names = [...new Set([...out.matchAll(/^\s+1\) (.*)$/gm)].map((m) => m[1].trim()))].slice(0, 2)
  return `${n(/(\d+) passing/)} passing ${n(/(\d+) failing/)} failing ${names.join(' | ')}`
}
console.log('RESULT unchanged hardhat:', suite('test:hardhat'))
console.log('RESULT unchanged root:', suite('test:root'))
for (const [id, [file, edit]] of Object.entries(rules)) {
  const files = trees.map((t) => path.join(root, t, file))
  const before = files.map((f) => fs.readFileSync(f, 'utf8'))
  files.forEach((f, i) => fs.writeFileSync(f, edit(before[i])))
  console.log(`RESULT ${id} hardhat:`, suite('test:hardhat'))
  console.log(`RESULT ${id} root:`, suite('test:root'))
  files.forEach((f, i) => fs.writeFileSync(f, before[i]))
}
