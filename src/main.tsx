import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App, { type SavedBattle } from './App.tsx'

type HotData = Partial<SavedBattle>
declare global {
  interface Window {
    claude?: { hot?: { data?: HotData; ready?: (start: (data: HotData) => void) => void; snapshot: (take: () => HotData) => void } }
  }
}

function boot(data: HotData) {
  // A battle is only picked up again if it is known whose it was.
  const saved = data.snapshot && data.profile !== undefined ? { snapshot: data.snapshot, spelt: data.spelt ?? [], profile: data.profile } : undefined
  createRoot(document.getElementById('root')!).render(<StrictMode><App saved={saved} /></StrictMode>)
}

const hot = window.claude?.hot
if (hot?.ready) hot.ready(boot)
else boot(hot?.data ?? {})
