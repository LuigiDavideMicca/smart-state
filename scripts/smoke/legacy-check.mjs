// The old names resolve to the new packages, in ESM and CommonJS: the same
// functions, not copies. Run from an app that installed both.
import { createRequire } from 'node:module'

const require = createRequire(`${process.cwd()}/`)
const [oldName, newName, ...names] = process.argv.slice(2)
const esmOld = await import(oldName)
const esmNew = await import(newName)
const cjsOld = require(oldName)
const cjsNew = require(newName)
for (const name of names) {
  if (typeof esmNew[name] !== 'function') throw new Error(`${newName} has no ${name}`)
  if (esmOld[name] !== esmNew[name]) throw new Error(`ESM ${oldName}.${name} is not ${newName}.${name}`)
  if (cjsOld[name] !== cjsNew[name]) throw new Error(`CJS ${oldName}.${name} is not ${newName}.${name}`)
}
console.log(`${oldName} → ${newName}: ${names.join(', ')} are the same functions, in ESM and CJS`)
