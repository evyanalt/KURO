import { useQuery } from '@tanstack/react-query'
import { getScheduleProvider } from '../providers/registry'
import type { ScheduleProviderId } from '../providers/types'
import { TimetableCache } from '../providers/cache'
import { TimetableRepository } from '../providers/repository'
import { getActiveProviderId } from '../providers/activeProvider'
import { isAndroidNative } from '../providers/capacitor/SomtodayBridge'

function getRepository(providerId: ScheduleProviderId) {
  const provider = getScheduleProvider(providerId)
  const cache = providerId === 'somtoday' && isAndroidNative()
    ? new TimetableCache(null)
    : undefined
  return new TimetableRepository(provider, cache)
}

export function useSchedule(date: string, providerId: ScheduleProviderId = getActiveProviderId()) {
  const repository = getRepository(providerId)

  return useQuery({
    queryKey: ['schedule', providerId, date],
    queryFn: async () => {
      const result = await repository.getDay(date)
      if (result.data) return result.data
      throw new Error(result.error?.message ?? 'The timetable is unavailable')
    },
  })
}

export function useScheduleRange(
  startDate: string,
  endDate: string,
  providerId: ScheduleProviderId = getActiveProviderId(),
) {
  const repository = getRepository(providerId)

  return useQuery({
    queryKey: ['schedule-range', providerId, startDate, endDate],
    queryFn: async () => {
      const result = await repository.getRange(startDate, endDate)
      if (result.data) return result.data
      throw new Error(result.error?.message ?? 'The timetable is unavailable')
    },
  })
}
