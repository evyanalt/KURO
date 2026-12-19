import { useQuery } from '@tanstack/react-query'
import { getScheduleProvider } from '../providers/registry'
import type { ScheduleProviderId } from '../providers/types'

export function useSchedule(date: string, providerId: ScheduleProviderId = 'mock') {
  const provider = getScheduleProvider(providerId)

  return useQuery({
    queryKey: ['schedule', provider.id, date],
    queryFn: () => provider.getSchedule(date),
  })
}

export function useScheduleRange(
  startDate: string,
  endDate: string,
  providerId: ScheduleProviderId = 'mock',
) {
  const provider = getScheduleProvider(providerId)

  return useQuery({
    queryKey: ['schedule-range', provider.id, startDate, endDate],
    queryFn: async () => {
      if (provider.getScheduleRange) {
        return provider.getScheduleRange(startDate, endDate)
      }

      const start = new Date(`${startDate}T12:00:00`)
      const end = new Date(`${endDate}T12:00:00`)
      const dates: string[] = []

      while (start <= end) {
        dates.push([
          start.getFullYear(),
          String(start.getMonth() + 1).padStart(2, '0'),
          String(start.getDate()).padStart(2, '0'),
        ].join('-'))
        start.setDate(start.getDate() + 1)
      }

      return Promise.all(dates.map((date) => provider.getSchedule(date)))
    },
  })
}
