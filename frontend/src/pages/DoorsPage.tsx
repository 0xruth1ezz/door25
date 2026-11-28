import { Button } from "@ui-sdk/solid/button"
import { Input, InputClear, InputGroup } from "@ui-sdk/solid/input"
import { createEffect, createMemo, createSignal, For, Show } from "solid-js"
import {
  ApiError,
  formatJson,
  inferDoorLabel,
  listDoors,
  type Door,
} from "../lib/api"

interface DoorsPageProps {
  initialDoors?: Door[]
  onUnauthorized: () => void
  onSynced: () => void
}

export function DoorsPage(props: DoorsPageProps) {
  const hasInitial = props.initialDoors !== undefined
  const [doors, setDoors] = createSignal<Door[]>(props.initialDoors ?? [])
  const [loading, setLoading] = createSignal(!hasInitial)
  const [error, setError] = createSignal<string | null>(null)
  const [query, setQuery] = createSignal("")
  // Start at 0 when server already supplied doors; increment on Refresh click.
  const [reloadTick, setReloadTick] = createSignal(hasInitial ? 0 : 1)

  createEffect(
    () => reloadTick(),
    (tick) => {
      if (tick === 0) return
      const controller = new AbortController()
      setLoading(true)
      setError(null)

      listDoors(controller.signal)
        .then((items) => {
          setDoors(items)
          props.onSynced()
        })
        .catch((err) => {
          if (controller.signal.aborted) return
          if (err instanceof ApiError && err.status === 401) {
            props.onUnauthorized()
            return
          }
          setError(err instanceof Error ? err.message : "Failed to load doors.")
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false)
        })

      return () => controller.abort()
    }
  )

  const filteredDoors = createMemo(() => {
    const q = query().trim().toLowerCase()
    if (!q) return doors()
    return doors().filter((door) => {
      if (door.uid.toLowerCase().includes(q)) return true
      return formatJson(door.door_info).toLowerCase().includes(q)
    })
  })

  return (
    <section aria-labelledby="doors-heading">
      <div class="page-head">
        <div class="page-head__group">
          <h1 id="doors-heading">My Doors</h1>
          <p class="page-head__sub">
            Select a door to dispatch an open request.
          </p>
        </div>

        <div class="page-head__actions">
          <span class="page-head__count">
            <span class="measured">{doors().length}</span> assigned
          </span>
          <Button
            class="btn btn--secondary btn--sm"
            disabled={loading()}
            focusableWhenDisabled
            onClick={() => setReloadTick((n) => n + 1)}
          >
            Refresh
          </Button>
        </div>
      </div>

      <Show when={!loading() && !error() && doors().length > 1}>
        <div class="register-toolbar">
          <InputGroup class="search-group">
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <Input
              class="search-group__input"
              type="search"
              aria-label="Filter doors"
              placeholder="Filter by UID or payload…"
              value={query()}
              onValueChange={setQuery}
            />
            <InputClear class="search-group__clear" aria-label="Clear filter">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="M18 6 6 18" />
                <path d="m6 6 12 12" />
              </svg>
            </InputClear>
          </InputGroup>
        </div>
      </Show>

      <Show
        when={!loading()}
        fallback={
          <div
            class="panel skeleton-list"
            aria-busy="true"
            aria-label="Loading doors"
          >
            <div class="skeleton-row" />
            <div class="skeleton-row" />
          </div>
        }
      >
        <Show
          when={!error()}
          fallback={
            <div class="panel empty-state" role="alert">
              <h2>Could not load doors</h2>
              <p>{error()}</p>
              <div class="empty-state__actions">
                <Button
                  class="btn btn--secondary"
                  onClick={() => setReloadTick((n) => n + 1)}
                >
                  Try again
                </Button>
              </div>
            </div>
          }
        >
          <Show
            when={doors().length > 0}
            fallback={
              <div class="panel empty-state">
                <h2>No doors assigned</h2>
                <p>
                  No door configurations are linked to this account yet. Ask an
                  administrator to assign access.
                </p>
              </div>
            }
          >
            <Show
              when={filteredDoors().length > 0}
              fallback={
                <div class="panel empty-state">
                  <h2>No matching doors</h2>
                  <p>No assigned doors match “{query()}”.</p>
                  <div class="empty-state__actions">
                    <Button
                      class="btn btn--secondary"
                      onClick={() => setQuery("")}
                    >
                      Clear filter
                    </Button>
                  </div>
                </div>
              }
            >
              <div class="panel">
                <table class="door-table">
                  <thead>
                    <tr>
                      <th scope="col">UID</th>
                      <th scope="col">Door Info</th>
                      <th scope="col">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    <For each={filteredDoors()}>
                      {(door) => {
                        const label = inferDoorLabel(door.door_info)
                        const href = `/door/${encodeURIComponent(door.uid)}/open`
                        return (
                          <tr>
                            <td class="door-table__uid" data-label="UID">
                              <div class="door-uid-stack">
                                <Show when={label}>
                                  <span class="door-name">{label}</span>
                                </Show>
                                <code class="measured door-uid">{door.uid}</code>
                              </div>
                            </td>
                            <td class="door-table__info" data-label="Door Info">
                              <pre class="payload">
                                {formatJson(door.door_info)}
                              </pre>
                            </td>
                            <td
                              class="door-table__action"
                              data-label="Actions"
                            >
                              <Button
                                class="btn btn--row"
                                aria-label={`Open door ${door.uid}`}
                                render={(btnProps) => (
                                  <a {...btnProps} href={href}>
                                    Open
                                  </a>
                                )}
                              />
                            </td>
                          </tr>
                        )
                      }}
                    </For>
                  </tbody>
                </table>
              </div>
            </Show>
          </Show>
        </Show>
      </Show>
    </section>
  )
}
