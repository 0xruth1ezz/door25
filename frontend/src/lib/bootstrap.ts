import type { Door, OpenDoorResult, User } from "./api"

export interface OpenPageBootstrap {
  uid: string
  result?: OpenDoorResult | null
  error?: string | null
}

export interface ServerBootstrapData {
  page: "login" | "doors" | "open" | "not-found"
  user: User | null
  generatedAt: string
  next?: string | null
  doors?: Door[]
  open?: OpenPageBootstrap
}

export function readBootstrapData(): ServerBootstrapData | null {
  const el = document.getElementById("__door25_data__")
  if (!el) return null
  const text = el.textContent
  el.remove()
  if (!text) return null
  try {
    return JSON.parse(text) as ServerBootstrapData
  } catch {
    return null
  }
}
