import { createLocalStorage, createPreference } from "@ui-sdk/core"

export type ColorMode = "auto" | "light" | "dark"

export const colorMode = createPreference<ColorMode>({
  values: ["auto", "light", "dark"],
  defaultValue: "auto",
  attribute: "data-mode",
  global: true,
  storage: createLocalStorage("door25-mode"),
})
