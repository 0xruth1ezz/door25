export interface User {
  pid: string
  name: string
  email: string
}

export interface LoginResponse {
  token: string
  pid: string
  name: string
  is_verified: boolean
}

export interface Door {
  id: number
  uid: string
  door_info: Record<string, unknown> | unknown | null
  created_at: string
  updated_at: string
}

export interface OpenDoorResult {
  door: Door
  response: unknown
}

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = "ApiError"
    this.status = status
  }
}

async function extractErrorMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as {
      description?: string
      error?: string
      message?: string
    }
    if (body.description) return body.description
    if (body.message) return body.message
    if (body.error) return body.error
  } catch {
    // Fallback to status text below.
  }
  return response.statusText || `Request failed (${response.status})`
}

async function apiRequest<T>(
  input: string,
  init: RequestInit = {}
): Promise<T> {
  const response = await fetch(input, {
    credentials: "same-origin",
    headers: {
      Accept: "application/json",
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...init.headers,
    },
    ...init,
  })

  if (!response.ok) {
    throw new ApiError(response.status, await extractErrorMessage(response))
  }

  if (response.status === 204) {
    return undefined as T
  }

  const text = await response.text()
  if (!text) return undefined as T
  return JSON.parse(text) as T
}

export async function getCurrentUser(signal?: AbortSignal): Promise<User | null> {
  try {
    return await apiRequest<User>("/api/auth/current", { signal })
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      return null
    }
    throw err
  }
}

export async function loginUser(
  email: string,
  password: string
): Promise<LoginResponse> {
  return apiRequest<LoginResponse>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  })
}

export async function logoutUser(): Promise<void> {
  await apiRequest<void>("/api/auth/logout", {
    method: "POST",
  })
}

export async function listDoors(signal?: AbortSignal): Promise<Door[]> {
  return apiRequest<Door[]>("/api/doors", { signal })
}

export async function openDoor(
  uid: string,
  signal?: AbortSignal
): Promise<OpenDoorResult> {
  return apiRequest<OpenDoorResult>(
    `/api/doors/open/${encodeURIComponent(uid)}`,
    {
      method: "POST",
      signal,
    }
  )
}

export function inferDoorLabel(doorInfo: unknown): string | null {
  if (!doorInfo || typeof doorInfo !== "object" || Array.isArray(doorInfo)) {
    return null
  }
  const obj = doorInfo as Record<string, unknown>
  const keys = [
    "doorName",
    "door_name",
    "name",
    "title",
    "label",
    "deviceName",
    "device_name",
    "communityName",
  ]
  for (const key of keys) {
    const val = obj[key]
    if (typeof val === "string" && val.trim().length > 0) {
      return val.trim()
    }
  }
  return null
}

export function formatJson(value: unknown): string {
  try {
    return JSON.stringify(value ?? null, null, 2)
  } catch {
    return String(value)
  }
}
