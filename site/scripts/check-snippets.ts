// Every ```ts check block of docs/*.md, typechecked against the workspace
// sources: what a page shows as a complete module compiles. Blocks without
// `check` are excerpts and are not compiled.
import { $ } from 'bun'
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const docs = join(import.meta.dir, '..', 'docs')
const out = join(import.meta.dir, '..', '.snippets')
rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })
let count = 0
for (const file of readdirSync(docs).filter((name) => name.endsWith('.md'))) {
  const text = readFileSync(join(docs, file), 'utf8')
  for (const [i, match] of [...text.matchAll(/```ts check\n([\s\S]*?)```/g)].entries()) {
    writeFileSync(join(out, `${file.replace(/\.md$/, '')}-${i}.ts`), match[1]!)
    count++
  }
}
writeFileSync(
  join(out, 'tsconfig.json'),
  JSON.stringify({ extends: '../../tsconfig.base.json', compilerOptions: { noEmit: true, lib: ['es2022', 'dom'] }, include: ['*.ts'] })
)
// the site's own TypeScript (CI installs the site alone), not whatever tsc is on the PATH
await $`bun ${join(import.meta.dir, '..', 'node_modules', 'typescript', 'bin', 'tsc')} -p ${out}`
console.log(`${count} doc snippets compile`)
rmSync(out, { recursive: true, force: true })
