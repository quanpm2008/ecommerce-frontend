export type AvatarTone = 'lime' | 'green' | 'sand' | 'blue' | 'gray'

const TONES: AvatarTone[] = ['lime', 'green', 'sand', 'blue']

/** Stable fresh pastel tone per id/name so a shop keeps the same colour everywhere. */
export function toneFor(key: string): AvatarTone {
  let hash = 2166136261
  for (const char of key) {
    hash ^= char.charCodeAt(0)
    hash = Math.imul(hash, 16777619)
  }
  return TONES[(hash >>> 0) % TONES.length]
}
