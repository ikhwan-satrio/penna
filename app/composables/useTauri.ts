export function useTauri() {
  const isTauri = computed(() => typeof window !== "undefined" && "__TAURI_INTERNALS__" in window)
  const platform = useState<string | null>("penna:platform", () => null)

  async function loadPlatform(): Promise<string | null> {
    if (!isTauri.value) return null
    if (platform.value !== null) return platform.value

    try {
      const { invoke } = await import("@tauri-apps/api/core")
      platform.value = await invoke<string>("get_platform")
    } catch {
      platform.value = "unknown"
    }

    return platform.value
  }

  const isMobilePlatform = computed(() => platform.value === "android" || platform.value === "ios")

  async function getWindow() {
    if (!isTauri.value) return null
    const { getCurrentWindow } = await import("@tauri-apps/api/window")
    return getCurrentWindow()
  }

  async function minimize() {
    const win = await getWindow()
    await win?.minimize()
  }

  async function toggleMaximize() {
    const win = await getWindow()
    await win?.toggleMaximize()
  }

  async function close() {
    const win = await getWindow()
    await win?.close()
  }

  async function isMaximized() {
    const win = await getWindow()
    return win ? await win.isMaximized() : false
  }

  async function onResized(callback: () => void) {
    const win = await getWindow()
    if (!win) return () => {}
    return win.onResized(callback)
  }

  return {
    isTauri,
    platform,
    isMobilePlatform,
    loadPlatform,
    minimize,
    toggleMaximize,
    close,
    isMaximized,
    onResized,
  }
}
