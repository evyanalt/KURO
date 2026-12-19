import { useQuery } from '@tanstack/react-query'
import type { ScheduleProfile } from '../models/scheduleProfile'
import { parseScheduleProfile } from '../lib/scheduleProfiles'

interface CommunityProfileEntry {
  id: string
  name: string
  school?: string
  path: string
}

interface CommunityProfileIndex {
  schemaVersion: 1
  profiles: CommunityProfileEntry[]
}

async function fetchCommunityProfiles(): Promise<ScheduleProfile[]> {
  const indexResponse = await fetch('/community/schedule-profiles/index.json')
  if (!indexResponse.ok) {
    throw new Error(`Could not load profile catalogue (HTTP ${indexResponse.status})`)
  }

  const index = await indexResponse.json() as CommunityProfileIndex
  if (index.schemaVersion !== 1 || !Array.isArray(index.profiles)) {
    throw new Error('Community profile catalogue has an unsupported format')
  }

  return Promise.all(index.profiles.map(async (entry) => {
    if (typeof entry.id !== 'string' || typeof entry.name !== 'string' || typeof entry.path !== 'string') {
      throw new Error('Community profile catalogue contains an invalid entry')
    }
    if (!entry.path.startsWith('/community/schedule-profiles/') || entry.path.includes('..')) {
      throw new Error(`Community profile "${entry.id}" has an invalid path`)
    }

    const response = await fetch(entry.path)
    if (!response.ok) {
      throw new Error(`Could not load profile "${entry.id}" (HTTP ${response.status})`)
    }
    const profile = parseScheduleProfile(await response.text())

    if (profile.id !== entry.id || profile.name !== entry.name || profile.provenance.origin !== 'community') {
      throw new Error(`Community profile metadata does not match catalogue entry "${entry.id}"`)
    }
    return profile
  }))
}

export function useCommunityScheduleProfiles() {
  return useQuery({
    queryKey: ['community-schedule-profiles', 1],
    queryFn: fetchCommunityProfiles,
    staleTime: 5 * 60_000,
  })
}
