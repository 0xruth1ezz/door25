import type { JSX } from "@solidjs/web"
import { Button } from "@ui-sdk/solid/button"
import { usePreference } from "@ui-sdk/solid/preferences"
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@ui-sdk/solid/segmented-control"
import {
  Toast,
  ToastClose,
  ToastDescription,
  ToastRegion,
  ToastTitle,
} from "@ui-sdk/solid/toast"
import { Show } from "solid-js"
import type { User } from "../lib/api"
import { colorMode, type ColorMode } from "../lib/preferences"
import { currentRoute, handleLinkClick } from "../lib/router"
import { toaster } from "../lib/toast"

interface ShellProps {
  user: User | null
  showNav: boolean
  onLogout: () => Promise<void>
  timestamp: string
  children: JSX.Element
}

export function Shell(props: ShellProps) {
  const mode = usePreference(colorMode)

  return (
    <div class="app-shell">
      <a class="skip" href="#main">
        Skip to content
      </a>

      <header class="topbar">
        <div class="container topbar__inner">
          <a
            class="brand"
            href={props.user ? "/doors" : "/login"}
            aria-label="Door25 home"
            onClick={handleLinkClick(props.user ? "/doors" : "/login")}
          >
            <img
              class="brand__logo"
              src="/static/logo.svg"
              alt=""
              width="28"
              height="28"
            />
            <span class="brand__name">Door25</span>
          </a>

          <div class="topbar__controls">
            <Show when={props.showNav && props.user}>
              <nav class="topbar__nav" aria-label="Primary">
                <a
                  class="topbar__link"
                  href="/doors"
                  aria-current={
                    currentRoute().kind === "doors" ? "page" : undefined
                  }
                  onClick={handleLinkClick("/doors")}
                >
                  Doors
                </a>
              </nav>
            </Show>

            <SegmentedControl
              class="mode-switch"
              aria-label="Color mode"
              value={mode().value}
              onValueChange={(next) => {
                if (next === "auto" || next === "light" || next === "dark") {
                  colorMode.set(next as ColorMode)
                }
              }}
            >
              <SegmentedControlIndicator class="mode-switch__indicator" />
              <SegmentedControlItem class="mode-switch__btn" value="auto">
                Auto
              </SegmentedControlItem>
              <SegmentedControlItem class="mode-switch__btn" value="light">
                Light
              </SegmentedControlItem>
              <SegmentedControlItem class="mode-switch__btn" value="dark">
                Dark
              </SegmentedControlItem>
            </SegmentedControl>

            <Show when={props.user}>
              {(u) => (
                <div class="topbar__user">
                  <span class="topbar__email" title={u().email}>
                    {u().email}
                  </span>
                  <Button
                    class="btn btn--secondary btn--sm"
                    pendingAnnouncement="Signing out"
                    onClick={() => props.onLogout()}
                  >
                    <span data-show="idle">Sign out</span>
                    <span data-show="pending">Signing out…</span>
                  </Button>
                </div>
              )}
            </Show>
          </div>
        </div>
      </header>

      <main id="main" class="app-main container">
        {props.children}
      </main>

      <footer class="app-footer">
        <div class="container app-footer__inner">
          <div class="app-footer__meta">
            <span class="app-footer__label">Synced</span>
            <time class="measured app-footer__time">{props.timestamp}</time>
          </div>
        </div>
      </footer>

      <ToastRegion
        toaster={toaster}
        side="bottom"
        align="end"
        class="toast-region"
        aria-label="Notifications"
      >
        {() => (
          <Toast class="toast-item">
            <div class="toast-item__body">
              <ToastTitle class="toast-item__title" />
              <ToastDescription class="toast-item__desc" />
            </div>
            <ToastClose class="toast-item__close" aria-label="Dismiss notification">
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
            </ToastClose>
          </Toast>
        )}
      </ToastRegion>
    </div>
  )
}
