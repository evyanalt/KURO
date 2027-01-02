import { useQuery } from '@tanstack/react-query'
import { getScheduleProvider } from '../providers/registry'
import type { ScheduleProviderId } from '../providers/types'
import { TimetableCache } from '../providers/cache'
import { TimetableRepository } from '../providers/repository'
import { getActiveProviderId } from '../providers/activeProvider'
import { isAndroidNative } from '../providers/capacitor/SomtodayBridge'

export function createScheduleRepository(providerId: ScheduleProviderId) {
  const provider = getScheduleProvider(providerId)
  const cache = (providerId === 'somtoday' || providerId === 'zermelo') && isAndroidNative()
    ? new TimetableCache(null)
    : undefined
  const accountId = providerId === 'somtoday'
    ? 'somtoday-account'
    : providerId === 'zermelo' ? 'zermelo-account' : 'demo-account'
  return new TimetableRepository(provider, cache, accountId)
}

export function useSchedule(date: string, providerId: ScheduleProviderId = getActiveProviderId()) {
  const repository = createScheduleRepository(providerId)

  return useQuery({
    queryKey: ['schedule', providerId, date],
    queryFn: async () => {
      const result = await repository.refreshDay(date)
      if (result.data) return result.data
      throw new Error(result.error?.message ?? 'The timetable is unavailable')
    },
    initialData: () => repository.getCachedDay(date).data,
    initialDataUpdatedAt: 0,
    staleTime: 0,
  })
}

export function useScheduleRange(
  startDate: string,
  endDate: string,
  providerId: ScheduleProviderId = getActiveProviderId(),
) {
  const repository = createScheduleRepository(providerId)

  return useQuery({
    queryKey: ['schedule-range', providerId, startDate, endDate],
    queryFn: async () => {
      const result = await repository.refreshRange(startDate, endDate)
      if (result.data) return result.data
      throw new Error(result.error?.message ?? 'The timetable is unavailable')
    },
    initialData: () => repository.getCachedRange(startDate, endDate).data,
    initialDataUpdatedAt: 0,
    staleTime: 0,
  })
}
