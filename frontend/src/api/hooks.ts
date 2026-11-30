import { useQuery } from '@tanstack/react-query'
import { api } from '.'

export function useLookups() {
  return useQuery({ queryKey: ['lookups'], queryFn: () => api.lookups(), staleTime: Infinity })
}
