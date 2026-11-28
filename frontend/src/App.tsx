import { Preferences } from "@ui-sdk/solid/preferences"
import {
  createEffect,
  createSignal,
  Match,
  onSettled,
  Show,
  Switch,
} from "solid-js"
import { Shell } from "./components/Shell"
import { getCurrentUser, logoutUser, type User } from "./lib/api"
import { colorMode } from "./lib/preferences"
import {
  currentLocation,
  currentRoute,
  navigate,
  safeNextPath,
} from "./lib/router"
import { toaster } from "./lib/toast"
import { DoorOpenPage } from "./pages/DoorOpenPage"
import { DoorsPage } from "./pages/DoorsPage"
import { LoginPage } from "./pages/LoginPage"
import { NotFoundPage } from "./pages/NotFoundPage"

function formatTimestamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

export function App() {
  const [user, setUser] = createSignal<User | null>(null)
  const [authReady, setAuthReady] = createSignal(false)
  const [timestamp, setTimestamp] = createSignal(formatTimestamp(new Date()))

  const touchTimestamp = () => setTimestamp(formatTimestamp(new Date()))

  async function refreshSession(): Promise<User | null> {
    try {
      const current = await getCurrentUser()
      setUser(current)
      touchTimestamp()
      return current
    } catch {
      setUser(null)
      return null
    } finally {
      setAuthReady(true)
    }
  }

  onSettled(() => {
    void refreshSession()
  })

  // Keep document title in sync with active route
  createEffect(
    () => currentRoute().kind,
    (kind) => {
      const titles: Record<typeof kind, string> = {
        home: "Door25",
        login: "Log In - Door25",
        doors: "My Doors - Door25",
        open: "Open Door - Door25",
        "not-found": "Not Found - Door25",
      }
      document.title = titles[kind]
    }
  )

  // Redirect between protected routes and /login based on session state
  createEffect(
    () => ({
      ready: authReady(),
      authed: user() !== null,
      route: currentRoute(),
      loc: currentLocation(),
    }),
    ({ ready, authed, route, loc }) => {
      if (!ready) return

      if (route.kind === "home") {
        navigate(authed ? "/doors" : "/login", { replace: true })
        return
      }

      if (route.kind === "login" && authed) {
        navigate(safeNextPath(route.next), { replace: true })
        return
      }

      if ((route.kind === "doors" || route.kind === "open") && !authed) {
        const next = encodeURIComponent(`${loc.pathname}${loc.search}`)
        navigate(`/login?next=${next}`, { replace: true })
      }
    }
  )

  function handleUnauthorized() {
    setUser(null)
    const loc = currentLocation()
    const next = encodeURIComponent(`${loc.pathname}${loc.search}`)
    navigate(`/login?next=${next}`, { replace: true })
  }

  async function handleLogout() {
    try {
      await logoutUser()
    } catch {
      // Clear local session state even if network fails
    }
    setUser(null)
    toaster.info("Signed out")
    navigate("/login", { replace: true })
  }

  async function handleLoginSuccess() {
    const route = currentRoute()
    const next = route.kind === "login" ? safeNextPath(route.next) : "/doors"
    await refreshSession()
    navigate(next, { replace: true })
  }

  return (
    <Preferences preferences={[colorMode]}>
      <Shell
        user={user()}
        showNav={currentRoute().kind !== "login"}
        onLogout={handleLogout}
        timestamp={timestamp()}
      >
        <Show
          when={authReady()}
          fallback={
            <div class="panel skeleton-list" aria-busy="true" aria-label="Loading console">
              <div class="skeleton-row" />
            </div>
          }
        >
          <Switch fallback={<NotFoundPage />}>
            <Match when={currentRoute().kind === "login"}>
              <LoginPage onSuccess={handleLoginSuccess} />
            </Match>
            <Match when={currentRoute().kind === "doors" && user()}>
              <DoorsPage
                onUnauthorized={handleUnauthorized}
                onSynced={touchTimestamp}
              />
            </Match>
            <Match
              when={
                currentRoute().kind === "open" && user()
                  ? (currentRoute() as { kind: "open"; uid: string }).uid
                  : undefined
              }
            >
              {(uid) => (
                <DoorOpenPage
                  uid={uid()}
                  onUnauthorized={handleUnauthorized}
                  onSynced={touchTimestamp}
                />
              )}
            </Match>
            <Match when={currentRoute().kind === "not-found"}>
              <NotFoundPage />
            </Match>
          </Switch>
        </Show>
      </Shell>
    </Preferences>
  )
}
