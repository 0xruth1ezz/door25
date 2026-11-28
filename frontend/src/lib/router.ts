import { createMemo, createSignal } from "solid-js"

export type AppRoute =
  | { kind: "home" }
  | { kind: "login"; next: string | null }
  | { kind: "doors" }
  | { kind: "open"; uid: string }
  | { kind: "not-found"; path: string }

const [locationState, setLocationState] = createSignal({
  pathname: window.location.pathname,
  search: window.location.search,
})

function syncFromWindow() {
  setLocationState({
    pathname: window.location.pathname,
    search: window.location.search,
  })
}

window.addEventListener("popstate", syncFromWindow)

export function navigate(to: string, options?: { replace?: boolean }) {
  const url = new URL(to, window.location.origin)
  const target = `${url.pathname}${url.search}${url.hash}`
  const current = `${window.location.pathname}${window.location.search}${window.location.hash}`
  if (target === current) return
  if (options?.replace) {
    window.history.replaceState(null, "", target)
  } else {
    window.history.pushState(null, "", target)
  }
  syncFromWindow()
}

export function safeNextPath(raw: string | null): string {
  if (!raw) return "/doors"
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/login")) {
    return "/doors"
  }
  return raw
}

export const currentLocation = locationState

export const currentRoute = createMemo<AppRoute>(() => {
  const { pathname, search } = locationState()
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname

  if (normalized === "/") {
    return { kind: "home" }
  }

  if (normalized === "/login") {
    const params = new URLSearchParams(search)
    return { kind: "login", next: params.get("next") }
  }

  if (normalized === "/doors") {
    return { kind: "doors" }
  }

  const openMatch = /^\/door\/([^/]+)\/open$/.exec(normalized)
  if (openMatch) {
    return { kind: "open", uid: decodeURIComponent(openMatch[1]) }
  }

  return { kind: "not-found", path: pathname }
})

export function handleLinkClick(to: string) {
  return (event: MouseEvent) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return
    }
    event.preventDefault()
    navigate(to)
  }
}
