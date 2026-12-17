<script setup lang="ts">
const { isTauri, isMobilePlatform, minimize, toggleMaximize, close, isMaximized, onResized } =
  useTauri()
const { saveActiveNote, toggleTheme } = useNoteActions()
const { openCommandPalette } = useCommands()
const tabsStore = useTabsStore()
const colorMode = useColorMode()

const isDark = computed(() => colorMode.value === "dark")
const activeTab = computed(() => tabsStore.activeTab)
const isNoteTab = computed(() => activeTab.value?.componentKey === "note")
const isDirty = computed(() => Boolean(activeTab.value?.isDirty))

const maximized = ref(false)
const isSaving = ref(false)
let unlistenResize: (() => void) | undefined

async function handleSave() {
  if (isSaving.value) return

  isSaving.value = true
  try {
    await saveActiveNote()
  } finally {
    isSaving.value = false
  }
}

onMounted(async () => {
  if (!isTauri.value) return

  maximized.value = await isMaximized()
  unlistenResize = await onResized(async () => {
    maximized.value = await isMaximized()
  })
})

onUnmounted(() => unlistenResize?.())
</script>

<template>
  <header
    data-tauri-drag-region
    class="bg-background/95 flex h-11 w-full shrink-0 items-center gap-2 border-b px-2 backdrop-blur select-none"
  >
    <UiSidebarTrigger class="size-11 shrink-0" />

    <div data-tauri-drag-region class="flex min-w-0 flex-1 items-center gap-2">
      <Icon name="lucide:feather" class="text-primary size-4 shrink-0" />
      <span class="text-sm font-semibold tracking-tight">penna</span>

      <template v-if="activeTab">
        <span class="text-muted-foreground text-sm">/</span>
        <span
          class="text-muted-foreground max-w-[40vw] truncate text-sm"
          :title="activeTab.subtitle ?? activeTab.title"
        >
          {{ activeTab.subtitle ?? activeTab.title }}
        </span>
        <span
          v-if="isDirty"
          class="size-1.5 shrink-0 rounded-full bg-amber-600"
          title="Unsaved changes"
        />
      </template>
    </div>

    <div class="flex shrink-0 items-center gap-1">
      <UiButton
        variant="ghost"
        size="icon-sm"
        class="size-11"
        title="Command palette (Ctrl/Cmd+K)"
        aria-label="Open command palette"
        @click="openCommandPalette()"
      >
        <Icon name="lucide:search" />
      </UiButton>

      <UiButton
        v-if="isNoteTab"
        variant="ghost"
        size="icon-sm"
        class="size-11"
        title="Save note (Ctrl/Cmd+S)"
        aria-label="Save note"
        :disabled="!isDirty || isSaving"
        @click="handleSave"
      >
        <Icon name="lucide:save" />
      </UiButton>

      <UiButton
        variant="ghost"
        size="icon-sm"
        class="size-11"
        :title="isDark ? 'Switch to light mode' : 'Switch to dark mode'"
        :aria-label="isDark ? 'Switch to light mode' : 'Switch to dark mode'"
        @click="toggleTheme"
      >
        <Icon v-if="isDark" name="lucide:sun" />
        <Icon v-else name="lucide:moon" />
      </UiButton>

      <template v-if="isTauri && !isMobilePlatform">
        <span class="bg-border mx-1 h-4 w-px" />

        <button
          type="button"
          title="Minimize"
          aria-label="Minimize"
          class="text-muted-foreground hover:bg-accent hover:text-accent-foreground inline-flex size-11 items-center justify-center rounded-md transition-colors"
          @click="minimize"
        >
          <Icon name="lucide:minus" class="size-4" />
        </button>

        <button
          type="button"
          :title="maximized ? 'Restore' : 'Maximize'"
          :aria-label="maximized ? 'Restore' : 'Maximize'"
          class="text-muted-foreground hover:bg-accent hover:text-accent-foreground inline-flex size-11 items-center justify-center rounded-md transition-colors"
          @click="toggleMaximize"
        >
          <Icon v-if="maximized" name="lucide:minimize-2" class="size-4" />
          <Icon v-else name="lucide:maximize-2" class="size-4" />
        </button>

        <button
          type="button"
          title="Close"
          aria-label="Close"
          class="text-muted-foreground hover:bg-destructive inline-flex size-11 items-center justify-center rounded-md transition-colors hover:text-white"
          @click="close"
        >
          <Icon name="lucide:x" class="size-4" />
        </button>
      </template>
    </div>
  </header>
</template>
