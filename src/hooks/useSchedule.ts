import { useQuery } from '@tanstack/react-query'
import { mockScheduleProvider } from '../lib/mockScheduleProvider'

export function useSchedule(date: string) {
  return useQuery({
    queryKey: ['schedule', date],
    queryFn: () => mockScheduleProvider.getSchedule(date),
  })
}
