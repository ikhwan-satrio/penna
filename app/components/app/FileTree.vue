<script setup lang="ts">
import { invoke } from "@tauri-apps/api/core"
import type { FileEntry } from "~/types/vault"

const props = defineProps<{
  entries: FileEntry[]
}>()

const emit = defineEmits<{
  open: [entry: FileEntry]
  rename: [payload: { entry: FileEntry; oldPath: string; newPath: string }]
  delete: [entry: FileEntry]
  mutated: []
  newNote: [parentPath: string]
}>()

const tabsStore = useTabsStore()
const dialogStore = useDialogStore()
const renameDialog = useRenameDialogStore()
const { refresh } = useVault()
const { newFolder, moveEntry } = useNoteActions()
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

async function handleNewFolder(entry: FileEntry) {
  await newFolder(entry.path)
}

function handleNewNote(entry: FileEntry) {
  emit("newNote", entry.path)
}

async function handleMove(entry: FileEntry) {
  await moveEntry(entry)
}

async function handleDelete(entry: FileEntry) {
  const confirmed = await dialogStore.open(
    entry.is_dir
      ? `Delete "${entry.name}" and everything inside it? This action cannot be undone.`
      : `Delete "${entry.name}"? This action cannot be undone.`,
    {
      title: entry.is_dir ? "Delete Folder" : "Delete File",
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
      <div class="group/item flex w-full items-center gap-1">
        <UiSidebarMenuButton
          v-if="row.entry.is_dir"
          class="h-11 min-w-0 flex-1"
          :tooltip="row.entry.name"
          @click="toggleFolder(row.entry)"
        >
          <span class="shrink-0" :style="{ width: `${row.depth * 12}px` }" />
          <Icon
            name="lucide:chevron-right"
            class="size-4 shrink-0 transition-transform"
            :class="{ 'rotate-90': isExpanded(row.entry) }"
          />
          <Icon v-if="isExpanded(row.entry)" name="lucide:folder-open" class="size-4 shrink-0" />
          <Icon v-else name="lucide:folder" class="size-4 shrink-0" />
          <span class="truncate">{{ row.entry.name }}</span>
        </UiSidebarMenuButton>

        <UiSidebarMenuButton
          v-else
          class="h-11 min-w-0 flex-1"
          :is-active="tabsStore.activeTabId === row.entry.path"
          :tooltip="row.entry.name"
          @click="emit('open', row.entry)"
        >
          <span class="shrink-0" :style="{ width: `${row.depth * 12}px` }" />
          <Icon name="lucide:file-text" class="size-4 shrink-0" />
          <span class="truncate">{{ row.entry.name }}</span>
        </UiSidebarMenuButton>

        <UiDropdownMenu>
          <UiDropdownMenuTrigger as-child>
            <button
              type="button"
              class="text-muted-foreground hover:bg-accent hover:text-foreground inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md transition-colors"
              :aria-label="`Actions for ${row.entry.name}`"
              @click.stop
            >
              <Icon name="lucide:more-horizontal" class="size-3.5" />
            </button>
          </UiDropdownMenuTrigger>

          <UiDropdownMenuContent align="end" class="w-44">
            <UiDropdownMenuItem v-if="row.entry.is_dir" @select="handleNewNote(row.entry)">
              <Icon name="lucide:file-plus" class="mr-2 size-3.5" />
              <span>New note</span>
            </UiDropdownMenuItem>

            <UiDropdownMenuItem v-if="row.entry.is_dir" @select="handleNewFolder(row.entry)">
              <Icon name="lucide:folder-plus" class="mr-2 size-3.5" />
              <span>New folder</span>
            </UiDropdownMenuItem>

            <UiDropdownMenuItem @select="handleOpenRename(row.entry)">
              <Icon name="lucide:pencil" class="mr-2 size-3.5" />
              <span>Rename</span>
            </UiDropdownMenuItem>

            <UiDropdownMenuItem @select="handleMove(row.entry)">
              <Icon name="lucide:folder-input" class="mr-2 size-3.5" />
              <span>Move to...</span>
            </UiDropdownMenuItem>

            <UiDropdownMenuSeparator />

            <UiDropdownMenuItem
              class="text-destructive focus:text-destructive"
              @select="handleDelete(row.entry)"
            >
              <Icon name="lucide:trash-2" class="mr-2 size-3.5" />
              <span>Delete</span>
            </UiDropdownMenuItem>
          </UiDropdownMenuContent>
        </UiDropdownMenu>
      </div>
    </UiSidebarMenuItem>
  </UiSidebarMenu>
</template>
