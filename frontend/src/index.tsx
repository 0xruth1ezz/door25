import "@fontsource-variable/dm-sans"
import "@fontsource-variable/jetbrains-mono"
import { render } from "@solidjs/web"
import { App } from "./App"
import { readBootstrapData } from "./lib/bootstrap"
import "./styles/app.css"

const root = document.getElementById("app")
if (root) {
  const initialData = readBootstrapData()
  root.replaceChildren()
  render(() => <App initialData={initialData} />, root)
}
