import type { HrmsApi } from './HrmsApi'
import { httpApi } from './httpApi'
import { createMockApi } from './mock/mockApi'

export const API_MODE: 'mock' | 'http' = import.meta.env.VITE_API_MODE === 'http' ? 'http' : 'mock'

export const api: HrmsApi = API_MODE === 'http' ? httpApi : createMockApi()

export { ApiError } from './HrmsApi'
export type { HrmsApi } from './HrmsApi'
