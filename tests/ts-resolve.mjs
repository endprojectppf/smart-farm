import { existsSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { registerHooks } from 'node:module'

// Lightweight ESM resolve hook so Node's native TypeScript runner resolves extensionless './foo' -> './foo.ts'
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (
      (specifier.startsWith('./') || specifier.startsWith('../')) &&
      !/\.[a-z0-9]+$/i.test(specifier) &&
      context.parentURL?.startsWith('file://')
    ) {
      const parentPath = fileURLToPath(context.parentURL)
      const tsUrl = new URL(`${specifier}.ts`, pathToFileURL(parentPath))
      if (existsSync(fileURLToPath(tsUrl))) {
        return { url: tsUrl.href, shortCircuit: true }
      }
      const indexUrl = new URL(`${specifier}/index.ts`, pathToFileURL(parentPath))
      if (existsSync(fileURLToPath(indexUrl))) {
        return { url: indexUrl.href, shortCircuit: true }
      }
    }
    return nextResolve(specifier, context)
  },
})
