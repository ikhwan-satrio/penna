import type { AppHotkey } from "@tanstack/vue-hotkeys"

export interface Command {
  id: string
  title: string
  description?: string
  group: string
  icon?: string
  hotkey?: AppHotkey | null
  run: () => void | Promise<void>
}
