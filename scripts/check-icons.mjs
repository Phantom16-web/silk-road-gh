// Fails the build if any <AIcon name="..."> uses an icon that does not exist.
// This is the mistake that turned every cart/search/arrow button into a notification bell.
import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"

const src = new URL("../src/", import.meta.url).pathname
const iconsFile = readFileSync(join(src, "AccountIcons.jsx"), "utf8")
const block = iconsFile.slice(iconsFile.indexOf("const P = {"), iconsFile.indexOf("\n}\n", iconsFile.indexOf("const P = {")))
const known = new Set([...block.matchAll(/^\s{2}([a-z]+):/gm)].map(m => m[1]))

const bad = []
for (const file of readdirSync(src).filter(f => f.endsWith(".jsx"))) {
  const text = readFileSync(join(src, file), "utf8")
  for (const m of text.matchAll(/<AIcon\s+name="([^"]+)"/g)) if (!known.has(m[1])) bad.push(`${file}: "${m[1]}"`)
}
if (bad.length) {
  console.error(`\nUnknown icon names (add them to src/AccountIcons.jsx):\n  ${bad.join("\n  ")}\n`)
  process.exit(1)
}
console.log(`check-icons: ${known.size} icons, all <AIcon name="..."> uses are valid`)
