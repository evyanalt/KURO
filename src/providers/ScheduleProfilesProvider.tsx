import { createContext, useContext, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { ScheduleProfile } from '../models/scheduleProfile'
import { genericScheduleProfile, parseScheduleProfile } from '../lib/scheduleProfiles'

interface StoredProfiles {
  schemaVersion: 1
  selectedProfileId: string
  customProfiles: ScheduleProfile[]
}

interface ScheduleProfilesContextValue {
  selectedProfileId: string
  customProfiles: ScheduleProfile[]
  storageError: string | null
  selectProfile: (id: string) => boolean
  saveCustomProfile: (profile: ScheduleProfile) => boolean
  deleteCustomProfile: (id: string) => boolean
  resetProfile: () => boolean
}

const STORAGE_KEY = 'kuro.scheduleProfiles'
const ScheduleProfilesContext = createContext<ScheduleProfilesContextValue | null>(null)

function readStoredProfiles(): {
  selectedProfileId: string
  customProfiles: ScheduleProfile[]
  error: string | null
} {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (!stored) {
      return {
        selectedProfileId: genericScheduleProfile.id,
        customProfiles: [],
        error: null,
      }
    }

    const value: unknown = JSON.parse(stored)
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      throw new Error('Stored settings must be an object')
    }

    const record = value as Record<string, unknown>
    if (record.schemaVersion !== 1 || typeof record.selectedProfileId !== 'string' || !Array.isArray(record.customProfiles)) {
      throw new Error('Stored profile settings use an unsupported format')
    }

    const customProfiles = record.customProfiles.map((profile) => {
      const validated = parseScheduleProfile(JSON.stringify(profile))
      if (validated.provenance.origin !== 'custom') {
        throw new Error(`Saved profile "${validated.id}" is not marked as custom`)
      }
      return validated
    })
    return {
      selectedProfileId: record.selectedProfileId,
      customProfiles,
      error: null,
    }
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'Unknown storage error'
    return {
      selectedProfileId: genericScheduleProfile.id,
      customProfiles: [],
      error: `Saved schedule profiles could not be loaded: ${detail}`,
    }
  }
}

export function ScheduleProfilesProvider({ children }: { children: ReactNode }) {
  const [stored, setStored] = useState(readStoredProfiles)
  const [storageError, setStorageError] = useState<string | null>(stored.error)

  function persist(next: StoredProfiles) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      setStored({
        selectedProfileId: next.selectedProfileId,
        customProfiles: next.customProfiles,
        error: null,
      })
      setStorageError(null)
      return true
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Unknown storage error'
      setStorageError(`Schedule profile changes could not be saved: ${detail}`)
      return false
    }
  }

  function selectProfile(id: string) {
    return persist({
      schemaVersion: 1,
      selectedProfileId: id,
      customProfiles: stored.customProfiles,
    })
  }

  function saveCustomProfile(profile: ScheduleProfile) {
    const customProfile = parseScheduleProfile(JSON.stringify({
      ...profile,
      provenance: { ...profile.provenance, origin: 'custom' },
    }))
    const customProfiles = [
      ...stored.customProfiles.filter((existing) => existing.id !== customProfile.id),
      customProfile,
    ]

    return persist({
      schemaVersion: 1,
      selectedProfileId: customProfile.id,
      customProfiles,
    })
  }

  function resetProfile() {
    return selectProfile(genericScheduleProfile.id)
  }

  function deleteCustomProfile(id: string) {
    if (!stored.customProfiles.some((profile) => profile.id === id)) return false

    return persist({
      schemaVersion: 1,
      selectedProfileId: stored.selectedProfileId === id
        ? genericScheduleProfile.id
        : stored.selectedProfileId,
      customProfiles: stored.customProfiles.filter((profile) => profile.id !== id),
    })
  }

  const value = useMemo<ScheduleProfilesContextValue>(() => ({
    selectedProfileId: stored.selectedProfileId,
    customProfiles: stored.customProfiles,
    storageError,
    selectProfile,
    saveCustomProfile,
    deleteCustomProfile,
    resetProfile,
  }), [stored, storageError])

  return (
    <ScheduleProfilesContext.Provider value={value}>
      {children}
    </ScheduleProfilesContext.Provider>
  )
}

export function useScheduleProfiles() {
  const value = useContext(ScheduleProfilesContext)
  if (!value) {
    throw new Error('useScheduleProfiles must be used within ScheduleProfilesProvider')
  }
  return value
}
