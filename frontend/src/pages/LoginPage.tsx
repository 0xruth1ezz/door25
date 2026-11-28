import { Button } from "@ui-sdk/solid/button"
import { Field, FieldError, FieldLabel } from "@ui-sdk/solid/field"
import { Input } from "@ui-sdk/solid/input"
import {
  PasswordInput,
  PasswordInputControl,
  PasswordInputToggle,
} from "@ui-sdk/solid/password-input"
import { createSignal, Show } from "solid-js"
import { ApiError, loginUser } from "../lib/api"
import { toaster } from "../lib/toast"

interface LoginPageProps {
  onSuccess: () => Promise<void>
}

export function LoginPage(props: LoginPageProps) {
  const [email, setEmail] = createSignal("")
  const [password, setPassword] = createSignal("")
  const [submitting, setSubmitting] = createSignal(false)
  const [errorMessage, setErrorMessage] = createSignal<string | null>(null)

  async function handleSubmit(
    event: SubmitEvent & { currentTarget: HTMLFormElement }
  ) {
    event.preventDefault()
    if (submitting()) return

    setErrorMessage(null)
    setSubmitting(true)

    try {
      await loginUser(email().trim(), password())
      toaster.success("Signed in")
      await props.onSuccess()
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setErrorMessage("Invalid email or password.")
      } else if (err instanceof Error) {
        setErrorMessage(err.message)
      } else {
        setErrorMessage("Unable to sign in. Try again.")
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section class="auth-layout" aria-labelledby="login-heading">
      <div class="auth-head">
        <h1 id="login-heading">Log In</h1>
        <p class="lead auth-head__lead">
          Sign in with your account to access your assigned doors.
        </p>
      </div>

      <div class="panel">
        <form class="auth-form" onSubmit={handleSubmit}>
          <Show when={errorMessage()}>
            {(msg) => (
              <div class="auth-banner" role="alert">
                {msg()}
              </div>
            )}
          </Show>

          <Field
            class="field"
            name="email"
            disabled={submitting()}
            invalid={errorMessage() ? true : undefined}
          >
            <FieldLabel class="field__label">Email</FieldLabel>
            <Input
              class="field__input"
              type="email"
              autocomplete="email"
              inputmode="email"
              required
              value={email()}
              onValueChange={(value) => {
                setEmail(value)
                if (errorMessage()) setErrorMessage(null)
              }}
            />
            <FieldError class="field__error" match="valueMissing">
              Enter your email address.
            </FieldError>
            <FieldError class="field__error" match="typeMismatch">
              Enter a valid email address.
            </FieldError>
          </Field>

          <Field
            class="field"
            name="password"
            disabled={submitting()}
            invalid={errorMessage() ? true : undefined}
          >
            <FieldLabel class="field__label">Password</FieldLabel>
            <PasswordInput
              class="password-group"
              name="password"
              autoComplete="current-password"
              required
              value={password()}
              onValueChange={(value) => {
                setPassword(value)
                if (errorMessage()) setErrorMessage(null)
              }}
            >
              {(state) => (
                <>
                  <PasswordInputControl class="password-group__input" />
                  <PasswordInputToggle
                    class="password-group__toggle"
                    aria-label="Show password"
                  >
                    {(toggle) =>
                      toggle.visible ? (
                        <svg
                          width="18"
                          height="18"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          stroke-width="2"
                          stroke-linecap="round"
                          stroke-linejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49" />
                          <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />
                          <path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143" />
                          <path d="m2 2 20 20" />
                        </svg>
                      ) : (
                        <svg
                          width="18"
                          height="18"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          stroke-width="2"
                          stroke-linecap="round"
                          stroke-linejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      )
                    }
                  </PasswordInputToggle>
                  <Show when={state.capsLock}>
                    <span class="visually-hidden">Caps Lock is on</span>
                  </Show>
                </>
              )}
            </PasswordInput>
            <FieldError class="field__error" match="valueMissing">
              Enter your password.
            </FieldError>
          </Field>

          <div class="auth-form__actions">
            <Button
              type="submit"
              class="btn btn--primary"
              disabled={submitting()}
              focusableWhenDisabled
              aria-busy={submitting() ? "true" : undefined}
            >
              {submitting() ? "Signing in…" : "Login"}
            </Button>
          </div>
        </form>
      </div>
    </section>
  )
}
