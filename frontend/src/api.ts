import type { Progress } from './course'
export type Saved = { id: string; version: number; progress: Progress }
export type Entry = Omit<Saved, 'progress'> & { modified: string }
export class ApiError extends Error {
  constructor(readonly status: number) {
    super('서버 응답 ' + status)
  }
}
export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch('/api/practices' + path, {
    ...init,
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(12000),
  })
  if (!response.ok) throw new ApiError(response.status)
  return response.status === 204 ? (undefined as T) : response.json()
}
export function persist(snapshot: Saved) {
  const { version, id } = snapshot
  return request<Saved>(version ? '/' + id : '', {
    method: version ? 'PUT' : 'POST',
    body: JSON.stringify(snapshot),
  })
}
