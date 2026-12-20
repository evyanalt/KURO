import { useEffect, useMemo, useState } from 'react'
import { usePreferences } from '../../providers/PreferencesProvider'
import { useScheduleProfiles } from '../../providers/ScheduleProfilesProvider'
import { useCommunityScheduleProfiles } from '../../hooks/useCommunityScheduleProfiles'
import {
  filterSomtodaySchools,
  findSomtodaySchoolProfile,
  loadSomtodaySchools,
  clearStoredSomtodaySchool,
  readStoredSomtodaySchool,
  saveStoredSomtodaySchool,
  type SomtodaySchool,
  type StoredSomtodaySchool,
} from '../../lib/somtodaySchools'
import { genericScheduleProfile } from '../../lib/scheduleProfiles'

export function SomtodaySchoolSelector() {
  const { t } = usePreferences()
  const { customProfiles, selectProfile, selectedProfileId, storageError } = useScheduleProfiles()
  const communityQuery = useCommunityScheduleProfiles()
  const [schools, setSchools] = useState<SomtodaySchool[]>([])
  const [loadError, setLoadError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const initialSelection = useMemo(() => readStoredSomtodaySchool(), [])
  const [selectedSchool, setSelectedSchool] = useState<StoredSomtodaySchool | null>(initialSelection.school)
  const [selectionError, setSelectionError] = useState<string | null>(initialSelection.error)
  const [notice, setNotice] = useState('')
  const [pendingProfileSchool, setPendingProfileSchool] = useState<SomtodaySchool | null>(null)
  const [profileLookupAttempted, setProfileLookupAttempted] = useState(false)
  const matches = useMemo(() => filterSomtodaySchools(schools, search), [schools, search])

  useEffect(() => {
    let active = true
    void loadSomtodaySchools().then((loadedSchools) => {
      if (active) setSchools(loadedSchools)
    }).catch((error: unknown) => {
      if (active) {
        setLoadError(error instanceof Error ? error.message : t('settings.schoolListLoadError'))
      }
    })
    return () => { active = false }
  }, [t])

  useEffect(() => {
    if (!selectedSchool || !schools.length) return
    const currentRegistryEntry = schools.find((school) => school.uuid === selectedSchool.uuid)
    if (
      !currentRegistryEntry
      || (
        selectedSchool.name === currentRegistryEntry.name
        && selectedSchool.city === currentRegistryEntry.city
        && selectedSchool.alias === currentRegistryEntry.alias
        && selectedSchool.zermeloPortal === currentRegistryEntry.zermeloPortal
      )
    ) return
    try {
      setSelectedSchool(saveStoredSomtodaySchool(currentRegistryEntry))
    } catch (error) {
      setSelectionError(error instanceof Error ? error.message : t('settings.schoolSaveError'))
    }
  }, [schools, selectedSchool, t])

  useEffect(() => {
    if (!pendingProfileSchool || communityQuery.isLoading) return
    const profiles = [genericScheduleProfile, ...(communityQuery.data ?? []), ...customProfiles]
    const profile = findSomtodaySchoolProfile(pendingProfileSchool, profiles)
    if (profile) {
      if (profile.id !== selectedProfileId && !selectProfile(profile.id)) {
        setSelectionError(storageError ?? t('settings.schoolProfileSaveError'))
        setNotice('')
      } else {
        setNotice(t('settings.schoolProfileSelected', { profile: profile.name }))
      }
    } else {
      setNotice(t(communityQuery.isError
        ? 'settings.schoolProfileNotFoundWithLoadError'
        : 'settings.schoolProfileNotFound'))
    }
    setPendingProfileSchool(null)
  }, [
    communityQuery.data,
    communityQuery.isLoading,
    customProfiles,
    pendingProfileSchool,
    selectProfile,
    selectedProfileId,
    storageError,
    t,
  ])

  function chooseSchool(school: SomtodaySchool) {
    setSelectionError(null)
    setNotice('')
    try {
      const saved = saveStoredSomtodaySchool(school)
      setSelectedSchool(saved)
      setPendingProfileSchool(school)
      setProfileLookupAttempted(true)
      setSearch('')
    } catch (error) {
      setSelectionError(error instanceof Error ? error.message : t('settings.schoolSaveError'))
    }
  }

  function clearSelection() {
    try {
      clearStoredSomtodaySchool()
      setSelectedSchool(null)
      setPendingProfileSchool(null)
      setNotice('')
      setSelectionError(null)
      setProfileLookupAttempted(false)
    } catch (error) {
      setSelectionError(error instanceof Error ? error.message : t('settings.schoolSaveError'))
    }
  }

  return (
    <div className="somtoday-school-selector">
      <h3>{t('settings.somtodaySchool')}</h3>
      <p className="settings-capability-note">{t('settings.somtodaySchoolHint')}</p>
      {selectedSchool && (
        <div className="somtoday-school-selected">
          <span>
            <strong>{selectedSchool.alias ?? selectedSchool.name}</strong>
            {selectedSchool.alias && <small>{selectedSchool.name}</small>}
            {selectedSchool.city && <small>{selectedSchool.city}</small>}
          </span>
          <button type="button" className="seed-color-reset" onClick={clearSelection}>
            {t('settings.clearSomtodaySchool')}
          </button>
        </div>
      )}
      <label className="builder-field">
        <span>{t('settings.searchSomtodaySchools')}</span>
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          autoComplete="off"
        />
      </label>
      {search.trim() && (
        <div className="somtoday-school-results" role="listbox" aria-label={t('settings.searchSomtodaySchools')}>
          {matches.length > 0 ? matches.map((school) => (
            <button
              type="button"
              role="option"
              aria-selected={selectedSchool?.uuid === school.uuid}
              key={school.uuid}
              onClick={() => chooseSchool(school)}
            >
              <span className="somtoday-school-result-name">
                <strong>{school.alias ?? school.name}</strong>
                {school.alias && <small>{school.name}</small>}
              </span>
              <span>{school.city}</span>
            </button>
          )) : <p>{t('settings.noSomtodaySchoolResults')}</p>}
        </div>
      )}
      {loadError && <p className="settings-inline-error" role="alert">{t('settings.schoolListLoadErrorDetail', { error: loadError })}</p>}
      {selectionError && <p className="settings-inline-error" role="alert">{selectionError}</p>}
      {profileLookupAttempted && communityQuery.isError && <p className="settings-inline-error" role="alert">{t('settings.schoolProfileLoadError')}</p>}
      {notice && <p className="settings-inline-notice" role="status">{notice}</p>}
    </div>
  )
}
