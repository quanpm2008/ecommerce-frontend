import { useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark'

const STORAGE_KEY = 'san:theme'

function readInitialTheme(): Theme {
  if (typeof document === 'undefined') return 'light'
  if (document.documentElement.classList.contains('dark')) return 'dark'
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY)
    if (saved === 'dark' || saved === 'light') return saved
  } catch {
    // Ignore storage access errors.
  }
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    return 'dark'
  }
  return 'light'
}

let currentTheme: Theme = readInitialTheme()
const listeners = new Set<() => void>()

function applyDomTheme(theme: Theme) {
  if (typeof document === 'undefined') return
  const isDark = theme === 'dark'
  document.documentElement.classList.toggle('dark', isDark)
  document.documentElement.style.colorScheme = isDark ? 'dark' : 'light'
}

function emit() {
  listeners.forEach((listener) => listener())
}

if (typeof window !== 'undefined') {
  applyDomTheme(currentTheme)
  window.addEventListener('storage', (event) => {
    if (event.key !== STORAGE_KEY) return
    const next: Theme = event.newValue === 'dark' ? 'dark' : event.newValue === 'light' ? 'light' : readInitialTheme()
    if (next !== currentTheme) {
      currentTheme = next
      applyDomTheme(next)
      emit()
    }
  })
}

export function getTheme(): Theme {
  return currentTheme
}

export function setTheme(next: Theme): void {
  if (next === currentTheme) {
    applyDomTheme(next)
    return
  }
  currentTheme = next
  applyDomTheme(next)
  try {
    window.localStorage.setItem(STORAGE_KEY, next)
  } catch {
    // Ignore storage quota or private mode errors.
  }
  emit()
}

export function toggleTheme(): Theme {
  const next: Theme = currentTheme === 'dark' ? 'light' : 'dark'
  setTheme(next)
  return next
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, getTheme, () => 'light' as Theme)
  return {
    theme,
    isDark: theme === 'dark',
    setTheme,
    toggleTheme,
  }
}
