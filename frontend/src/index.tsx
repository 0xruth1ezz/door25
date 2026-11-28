import "@fontsource-variable/dm-sans"
import "@fontsource-variable/jetbrains-mono"
import { render } from "@solidjs/web"
import { App } from "./App"
import "./styles/app.css"

const root = document.getElementById("app")
if (root) {
  render(() => <App />, root)
}
