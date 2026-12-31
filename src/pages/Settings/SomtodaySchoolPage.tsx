import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Search } from 'lucide-react'
import { Link } from 'react-router-dom'
import { AnimatedList, type AnimatedListItem } from '../../components/schoolwork/AnimatedList'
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

type SchoolSearchResult = AnimatedListItem & { school: SomtodaySchool }

export function SomtodaySchoolPage() {
  const { t } = usePreferences()
  const { customProfiles, selectProfile, selectedProfileId, storageError } = useScheduleProfiles()
  const communityQuery = useCommunityScheduleProfiles()
  const [schools, setSchools] = useState<SomtodaySchool[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const initialSelection = useMemo(() => readStoredSomtodaySchool(), [])
  const [selectedSchool, setSelectedSchool] = useState<StoredSomtodaySchool | null>(initialSelection.school)
  const [selectionError, setSelectionError] = useState<string | null>(initialSelection.error)
  const [notice, setNotice] = useState('')
  const [pendingProfileSchool, setPendingProfileSchool] = useState<SomtodaySchool | null>(null)
  const [profileLookupAttempted, setProfileLookupAttempted] = useState(false)
  const matches = useMemo(() => filterSomtodaySchools(schools, search), [schools, search])
  const results = useMemo<SchoolSearchResult[]>(() => matches.map((school) => ({
    id: school.uuid,
    title: school.alias ?? school.name,
    description: [
      school.alias ? school.name : null,
      school.city,
    ].filter(Boolean).join(' · '),
    meta: selectedSchool?.uuid === school.uuid ? t('settings.selected') : undefined,
    school,
  })), [matches, selectedSchool, t])

  useEffect(() => {
    let active = true
    void loadSomtodaySchools().then((loadedSchools) => {
      if (active) {
        setSchools(loadedSchools)
        setLoading(false)
      }
    }).catch((error: unknown) => {
      if (active) {
        setLoadError(error instanceof Error ? error.message : t('settings.schoolListLoadError'))
        setLoading(false)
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
    <section className="settings-page somtoday-school-page" aria-labelledby="somtoday-school-title">
      <Link className="theme-back-link" to="/settings">
        <ArrowLeft size={17} aria-hidden="true" />
        {t('settings.backToSettings')}
      </Link>
      <header className="page-header">
        <div>
          <span className="page-kicker">{t('settings.eyebrow')}</span>
          <h1 id="somtoday-school-title">{t('settings.somtodaySchool')}</h1>
        </div>
      </header>
      <p className="page-subtitle">{t('settings.somtodaySchoolHint')}</p>

      <section className="settings-section somtoday-school-selector" aria-label={t('settings.somtodaySchool')}>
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
        <label className="somtoday-school-search">
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            autoComplete="off"
            aria-label={t('settings.searchSomtodaySchools')}
            placeholder={t('settings.searchSomtodaySchools')}
          />
        </label>
        {search.trim() && loading && <p className="somtoday-school-message" role="status">{t('settings.schoolListLoading')}</p>}
        {search.trim() && !loading && !loadError && results.length > 0 && (
          <AnimatedList
            items={results}
            onItemSelect={(item) => chooseSchool(item.school)}
            ariaLabel={t('settings.searchSomtodaySchools')}
            className="somtoday-school-results"
            maxHeight={460}
            stagger={0.035}
          />
        )}
        {search.trim() && !loading && !loadError && results.length === 0 && (
          <p className="somtoday-school-message" role="status">{t('settings.noSomtodaySchoolResults')}</p>
        )}
        {loadError && <p className="settings-inline-error" role="alert">{t('settings.schoolListLoadErrorDetail', { error: loadError })}</p>}
        {selectionError && <p className="settings-inline-error" role="alert">{selectionError}</p>}
        {profileLookupAttempted && communityQuery.isError && <p className="settings-inline-error" role="alert">{t('settings.schoolProfileLoadError')}</p>}
        {notice && <p className="settings-inline-notice" role="status">{notice}</p>}
      </section>
    </section>
  )
}
