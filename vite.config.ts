import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

function readBuildInfo() {
  const changenotes = readFileSync(new URL('./changenotes.md', import.meta.url), 'utf8')
  const versionName = changenotes.match(/^Version name:\s*(.+)$/m)?.[1]?.trim() || '0.1.0'
  const versionCode = changenotes.match(/^Version code:\s*(.+)$/m)?.[1]?.trim() || '—'
  let commit = 'unknown'

  try {
    commit = execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim()
  } catch {
    // The build can still run outside a Git checkout.
  }

  return {
    versionName,
    versionCode,
    commit,
    buildDate: new Date().toISOString(),
  }
}

const buildInfo = readBuildInfo()

export default defineConfig({
  plugins: [react()],
  define: {
    __KURO_BUILD_INFO__: JSON.stringify(buildInfo),
  },
})
