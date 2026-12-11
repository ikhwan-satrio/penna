<script setup lang="ts">
import { getCurrentWindow } from "@tauri-apps/api/window"

const tabsStore = useTabsStore()
const { refresh } = useVault()
const { loadPlatform } = useTauri()

const isQuitting = ref(false)
const isHandlingClose = ref(false)
let unlistenClose: (() => void) | undefined

useGlobalHotkeys()

onMounted(() => {
  void loadPlatform()
  refresh()
  tabsStore.hydrate()
})

onMounted(async () => {
  const appWindow = getCurrentWindow()

  unlistenClose = await appWindow.onCloseRequested(async (event) => {
    if (isQuitting.value) return

    event.preventDefault()

    if (isHandlingClose.value) return
    isHandlingClose.value = true

    try {
      const hasDirtyTabs = tabsStore.tabs.some((tab) => tab.isDirty)

      if (hasDirtyTabs) {
        const canQuit = await tabsStore.closeAllTabs()
        if (!canQuit) return
      }

      isQuitting.value = true
      await appWindow.close()
    } catch {
      isQuitting.value = false
    } finally {
      isHandlingClose.value = false
    }
  })
})

onUnmounted(() => {
  unlistenClose?.()
})
</script>

<template>
  <UiSidebarProvider class="h-svh w-full overflow-hidden">
    <AppSidebar />

    <UiSidebarInset class="flex h-svh min-h-0 min-w-0 flex-col overflow-hidden">
      <AppTitleBar />

      <main class="flex min-h-0 flex-1 flex-col overflow-hidden">
        <slot />
      </main>
    </UiSidebarInset>
  </UiSidebarProvider>
</template>
