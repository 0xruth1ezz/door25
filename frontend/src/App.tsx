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
import type { ServerBootstrapData } from "./lib/bootstrap"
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

interface AppProps {
  initialData: ServerBootstrapData | null
}

export function App(props: AppProps) {
  const hasServerBootstrap = props.initialData !== null
  const [user, setUser] = createSignal<User | null>(
    props.initialData?.user ?? null
  )
  const [authReady, setAuthReady] = createSignal(hasServerBootstrap)
  const [timestamp, setTimestamp] = createSignal(
    props.initialData?.generatedAt ?? formatTimestamp(new Date())
  )

  const touchTimestamp = () => setTimestamp(formatTimestamp(new Date()))

  // Only fetch /api/auth/current when running without Rust SSR (e.g. Vite dev server).
  onSettled(() => {
    if (hasServerBootstrap) return
    getCurrentUser()
      .then((current) => {
        setUser(current)
        touchTimestamp()
      })
      .catch(() => {
        setUser(null)
      })
      .finally(() => {
        setAuthReady(true)
      })
  })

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

  // Client-side guard fallback when running in dev mode without Rust SSR.
  createEffect(
    () => ({
      ready: authReady(),
      authed: user() !== null,
      route: currentRoute(),
      loc: currentLocation(),
    }),
    ({ ready, authed, route, loc }) => {
      if (!ready || hasServerBootstrap) return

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
    window.location.assign(`/login?next=${next}`)
  }

  async function handleLogout() {
    try {
      await logoutUser()
    } catch {
      // Clear local session state even if network fails
    }
    setUser(null)
    toaster.info("Signed out")
    window.location.assign("/login")
  }

  async function handleLoginSuccess() {
    const route = currentRoute()
    const next =
      route.kind === "login"
        ? safeNextPath(route.next ?? props.initialData?.next ?? null)
        : "/doors"
    // Perform a server navigation so the backend guards & executes /doors or /door/:uid/open server-side.
    window.location.assign(next)
  }

  const initialDoors =
    props.initialData?.page === "doors" ? props.initialData.doors : undefined
  const initialOpen =
    props.initialData?.page === "open" ? props.initialData.open : undefined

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
            <div
              class="panel skeleton-list"
              aria-busy="true"
              aria-label="Loading console"
            >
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
                initialDoors={initialDoors}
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
                  initialDispatch={
                    initialOpen?.uid === uid() ? initialOpen : undefined
                  }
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
