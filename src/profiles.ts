export const MAX_PROFILES = 10

/** Players on this device. Their names are kept in each player's own settings. */
export interface Profiles {
  ids: string[]
  /** Who is playing. Never saved or guessed: null until someone picks their name. */
  active: string | null
}

const KEY = 'spelling-annihilation-profiles-v1'
/** The first player has an empty id and uses the original keys, so older saves still load. */
const FIRST: Profiles = { ids: [''], active: null }

export const profileKey = (key: string, profile: string) => profile ? `${key}-${profile}` : key

export function loadProfiles(): Profiles {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null') as Partial<Profiles> | null
    const ids = Array.isArray(saved?.ids) ? saved.ids.filter((id) => typeof id === 'string') : []
    if (!ids.length) return FIRST
    return { ids, active: null }
  } catch { return FIRST }
}

function saveProfiles(profiles: Profiles) {
  try { localStorage.setItem(KEY, JSON.stringify({ ids: profiles.ids })) } catch { /* Players just last for this visit. */ }
  return profiles
}

export function addProfile(profiles: Profiles): Profiles {
  if (profiles.ids.length >= MAX_PROFILES) return profiles
  let number = Date.now()
  while (profiles.ids.includes(number.toString(36))) number += 1
  const id = number.toString(36)
  return saveProfiles({ ids: [...profiles.ids, id], active: id })
}

/** Removes the player along with the data saved under the given keys. The last player always stays. */
export function removeProfile(profiles: Profiles, id: string, keys: string[]): Profiles {
  const ids = profiles.ids.filter((other) => other !== id)
  if (!ids.length) return profiles
  try { keys.forEach((key) => localStorage.removeItem(profileKey(key, id))) } catch { /* Nothing was saved. */ }
  return saveProfiles({ ids, active: profiles.active === id ? null : profiles.active })
}
