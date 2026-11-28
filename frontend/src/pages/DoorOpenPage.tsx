import { Button } from "@ui-sdk/solid/button"
import { createEffect, createSignal, onSettled, Show } from "solid-js"
import { ApiError, formatJson, openDoor, type OpenDoorResult } from "../lib/api"
import type { OpenPageBootstrap } from "../lib/bootstrap"
import { toaster } from "../lib/toast"

interface DoorOpenPageProps {
  uid: string
  initialDispatch?: OpenPageBootstrap
  onUnauthorized: () => void
  onSynced: () => void
}

export function DoorOpenPage(props: DoorOpenPageProps) {
  const hasInitial = props.initialDispatch !== undefined
  const [result, setResult] = createSignal<OpenDoorResult | null>(
    props.initialDispatch?.result ?? null
  )
  const [loading, setLoading] = createSignal(!hasInitial)
  const [error, setError] = createSignal<string | null>(
    props.initialDispatch?.error ?? null
  )

  async function dispatch(uid: string, signal?: AbortSignal) {
    setLoading(true)
    setError(null)

    try {
      const data = await openDoor(uid, signal)
      if (signal?.aborted) return
      setResult(data)
      props.onSynced()
      toaster.success("Door dispatch sent", { description: uid })
    } catch (err) {
      if (signal?.aborted) return
      if (err instanceof ApiError && err.status === 401) {
        props.onUnauthorized()
        return
      }
      const message =
        err instanceof Error ? err.message : "Failed to open door."
      setError(message)
      toaster.error("Dispatch failed", { description: message })
    } finally {
      if (!signal?.aborted) {
        setLoading(false)
      }
    }
  }

  onSettled(() => {
    if (!hasInitial) return
    if (props.initialDispatch?.error) {
      toaster.error("Dispatch failed", {
        description: props.initialDispatch.error,
      })
    } else if (props.initialDispatch?.result) {
      toaster.success("Door dispatch sent", { description: props.uid })
    }
  })

  // Only auto-dispatch from the browser when not already executed server-side.
  createEffect(
    () => props.uid,
    (uid) => {
      if (props.initialDispatch?.uid === uid) return
      const controller = new AbortController()
      setResult(null)
      void dispatch(uid, controller.signal)
      return () => controller.abort()
    }
  )

  async function copyPayload(label: string, value: unknown) {
    try {
      await navigator.clipboard.writeText(formatJson(value))
      toaster.success(`${label} copied`)
    } catch {
      toaster.error("Clipboard unavailable")
    }
  }

  return (
    <section aria-labelledby="open-heading">
      <div class="page-head">
        <div class="page-head__group">
          <h1 id="open-heading">Opening Door</h1>
          <p class="measured page-head__id">{props.uid}</p>
        </div>

        <div class="page-head__actions">
          <Show
            when={!loading()}
            fallback={
              <span class="status-chip status-chip--pending">Dispatching…</span>
            }
          >
            <Show
              when={!error()}
              fallback={
                <span class="status-chip status-chip--error">Failed</span>
              }
            >
              <span class="status-chip status-chip--ok">Dispatched</span>
            </Show>
          </Show>

          <Button
            class="btn btn--primary"
            pendingAnnouncement="Dispatching door open request"
            onClick={() => dispatch(props.uid)}
          >
            <svg
              data-show="pending"
              class="btn__spinner"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M21 12a9 9 0 1 1-6.219-8.56" />
            </svg>
            <span data-show="idle">Dispatch again</span>
            <span data-show="pending">Dispatching…</span>
          </Button>

          <Button
            class="btn btn--secondary"
            render={(btnProps) => (
              <a {...btnProps} href="/doors">
                Back to doors
              </a>
            )}
          />
        </div>
      </div>

      <Show
        when={!error()}
        fallback={
          <div class="panel empty-state" role="alert">
            <h2>Could not open door</h2>
            <p>{error()}</p>
            <div class="empty-state__actions">
              <Button
                class="btn btn--primary"
                onClick={() => dispatch(props.uid)}
              >
                Retry dispatch
              </Button>
              <Button
                class="btn btn--secondary"
                render={(btnProps) => (
                  <a {...btnProps} href="/doors">
                    Back to doors
                  </a>
                )}
              />
            </div>
          </div>
        }
      >
        <Show
          when={result()}
          fallback={
            <div
              class="panels dispatch-grid"
              aria-busy="true"
              aria-label="Dispatching open request"
            >
              <section class="dispatch-pane">
                <header class="dispatch-pane__head">
                  <h2>Door</h2>
                </header>
                <div class="skeleton-row" />
              </section>
              <section class="dispatch-pane">
                <header class="dispatch-pane__head">
                  <h2>Response</h2>
                </header>
                <div class="skeleton-row" />
              </section>
            </div>
          }
        >
          {(record) => (
            <div class="panels dispatch-grid">
              <section
                class="dispatch-pane"
                aria-labelledby="door-payload-heading"
              >
                <header class="dispatch-pane__head">
                  <h2 id="door-payload-heading">Door</h2>
                  <Button
                    class="btn btn--secondary btn--sm"
                    onClick={() => copyPayload("Door payload", record().door)}
                  >
                    Copy
                  </Button>
                </header>
                <pre class="payload">{formatJson(record().door)}</pre>
              </section>

              <section
                class="dispatch-pane"
                aria-labelledby="response-payload-heading"
              >
                <header class="dispatch-pane__head">
                  <h2 id="response-payload-heading">Response</h2>
                  <Button
                    class="btn btn--secondary btn--sm"
                    onClick={() =>
                      copyPayload("Response payload", record().response)
                    }
                  >
                    Copy
                  </Button>
                </header>
                <pre class="payload">{formatJson(record().response)}</pre>
              </section>
            </div>
          )}
        </Show>
      </Show>
    </section>
  )
}
