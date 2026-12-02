<script setup lang="ts">
import { invoke } from "@tauri-apps/api/core"
import {
  ChevronRight,
  FileText,
  Folder,
  FolderOpen,
  MoreHorizontal,
  Pencil,
  Trash2,
} from "@lucide/vue"
import type { FileEntry } from "~/types/vault"

const props = defineProps<{
  entries: FileEntry[]
}>()

const emit = defineEmits<{
  open: [entry: FileEntry]
  rename: [payload: { entry: FileEntry; oldPath: string; newPath: string }]
  delete: [entry: FileEntry]
  mutated: []
}>()

const tabsStore = useTabsStore()
const dialogStore = useDialogStore()
const renameDialog = useRenameDialogStore()
const { refresh } = useVault()
const collapsed = ref<Set<string>>(new Set())

interface FlatEntry {
  entry: FileEntry
  depth: number
}

const rows = computed(() => {
  const result: FlatEntry[] = []

  function walk(entries: FileEntry[], depth: number) {
    for (const entry of entries) {
      result.push({ entry, depth })

      if (entry.is_dir && !collapsed.value.has(entry.path)) {
        walk(entry.children ?? [], depth + 1)
      }
    }
  }

  walk(props.entries, 0)
  return result
})

function isExpanded(entry: FileEntry) {
  return !collapsed.value.has(entry.path)
}

function toggleFolder(entry: FileEntry) {
  const next = new Set(collapsed.value)

  if (next.has(entry.path)) {
    next.delete(entry.path)
  } else {
    next.add(entry.path)
  }

  collapsed.value = next
}

function handleOpenRename(entry: FileEntry) {
  renameDialog.open(entry, async (payload) => {
    emit("rename", payload)
    emit("mutated")
    await refresh()
  })
}

async function handleDelete(entry: FileEntry) {
  const confirmed = await dialogStore.open(
    `Delete "${entry.name}"? This action cannot be undone.`,
    {
      title: "Delete File",
      confirmText: "Delete",
      cancelText: "Cancel",
      variant: "destructive",
    },
  )

  if (!confirmed) return

  await invoke("delete_file", { relativePath: entry.path })
  emit("delete", entry)
  emit("mutated")
  await refresh()
}
</script>

<template>
  <UiSidebarMenu>
    <UiSidebarMenuItem v-for="row in rows" :key="row.entry.path">
      <UiSidebarMenuButton
        v-if="row.entry.is_dir"
        :tooltip="row.entry.name"
        @click="toggleFolder(row.entry)"
      >
        <span
          class="shrink-0"
          :style="{ width: `${row.depth * 12}px` }"
        />
        <ChevronRight
          class="size-4 shrink-0 transition-transform"
          :class="{ 'rotate-90': isExpanded(row.entry) }"
        />
        <FolderOpen v-if="isExpanded(row.entry)" class="size-4 shrink-0" />
        <Folder v-else class="size-4 shrink-0" />
        <span class="truncate">{{ row.entry.name }}</span>
      </UiSidebarMenuButton>

      <div v-else class="group/item flex w-full items-center gap-1">
        <UiSidebarMenuButton
          class="min-w-0 flex-1"
          :is-active="tabsStore.activeTabId === row.entry.path"
          :tooltip="row.entry.name"
          @click="emit('open', row.entry)"
        >
          <span
            class="shrink-0"
            :style="{ width: `${row.depth * 12}px` }"
          />
          <FileText class="size-4 shrink-0" />
          <span class="truncate">{{ row.entry.name }}</span>
        </UiSidebarMenuButton>

        <UiDropdownMenu>
          <UiDropdownMenuTrigger as-child>
            <button
              type="button"
              class="text-muted-foreground hover:bg-accent hover:text-foreground inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md opacity-75 transition-opacity group-hover/item:opacity-100"
              :aria-label="`Actions for ${row.entry.name}`"
              @click.stop
            >
              <MoreHorizontal class="size-3.5" />
            </button>
          </UiDropdownMenuTrigger>

          <UiDropdownMenuContent align="end" class="w-40">
            <UiDropdownMenuItem @select="handleOpenRename(row.entry)">
              <Pencil class="mr-2 size-3.5" />
              <span>Rename</span>
            </UiDropdownMenuItem>

            <UiDropdownMenuSeparator />

            <UiDropdownMenuItem
              class="text-destructive focus:text-destructive"
              @select="handleDelete(row.entry)"
            >
              <Trash2 class="mr-2 size-3.5" />
              <span>Delete</span>
            </UiDropdownMenuItem>
          </UiDropdownMenuContent>
        </UiDropdownMenu>
      </div>
    </UiSidebarMenuItem>
  </UiSidebarMenu>
</template>
