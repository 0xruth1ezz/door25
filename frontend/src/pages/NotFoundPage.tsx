import { Button } from "@ui-sdk/solid/button"
import { handleLinkClick } from "../lib/router"

export function NotFoundPage() {
  return (
    <section class="error-state" aria-labelledby="not-found-heading">
      <p class="reading">404</p>
      <h1 id="not-found-heading">Page not found</h1>
      <p class="lead error-state__copy">
        The route you requested does not exist on this server.
      </p>
      <div class="error-state__actions">
        <Button
          class="btn btn--secondary"
          render={(btnProps) => (
            <a {...btnProps} href="/doors" onClick={handleLinkClick("/doors")}>
              Back to doors
            </a>
          )}
        />
      </div>
    </section>
  )
}
