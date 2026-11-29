<script setup lang="ts">
import { resolveComponent } from "vue"
import { invoke } from "@tauri-apps/api/core"
import {
  ChevronRight,
  FileText,
  Folder,
  MoreHorizontal,
  Pencil,
  Trash2,
} from "@lucide/vue"
import type { FileEntry } from "~/types/vault"

defineOptions({ name: "AppFileTree" })

withDefaults(
  defineProps<{
    entries: FileEntry[]
    nested?: boolean
  }>(),
  {
    nested: false,
  },
)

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

const SidebarMenu = resolveComponent("UiSidebarMenu")
const SidebarMenuItem = resolveComponent("UiSidebarMenuItem")
const SidebarMenuSub = resolveComponent("UiSidebarMenuSub")
const SidebarMenuSubItem = resolveComponent("UiSidebarMenuSubItem")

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

  await invoke("delete_file", {
    relativePath: entry.path,
  })

  emit("delete", entry)
  emit("mutated")
  await refresh()
}
</script>

<template>
  <component :is="nested ? SidebarMenuSub : SidebarMenu">
    <component :is="nested ? SidebarMenuSubItem : SidebarMenuItem" v-for="entry in entries" :key="entry.path">
      <UiCollapsible v-if="entry.is_dir" :default-open="true">
        <UiCollapsibleTrigger as-child>
          <UiSidebarMenuButton :tooltip="entry.name" class="[&[data-state=open]>svg]:rotate-90">
            <ChevronRight class="transition-transform" />
            <Folder />
            <span class="truncate">{{ entry.name }}</span>
          </UiSidebarMenuButton>
        </UiCollapsibleTrigger>

        <UiCollapsibleContent>
          <AppFileTree :entries="entry.children ?? []" nested @open="emit('open', $event)"
            @rename="emit('rename', $event)" @delete="emit('delete', $event)" @mutated="emit('mutated')" />
        </UiCollapsibleContent>
      </UiCollapsible>

      <div v-else class="group/item flex w-full items-center gap-1">
        <UiSidebarMenuButton class="min-w-0 flex-1" :is-active="tabsStore.activeTabId === entry.path"
          :tooltip="entry.name" @click="emit('open', entry)">
          <FileText />
          <span class="truncate">{{ entry.name }}</span>
        </UiSidebarMenuButton>

        <UiDropdownMenu>
          <UiDropdownMenuTrigger as-child>
            <button type="button"
              class="text-muted-foreground hover:bg-accent hover:text-foreground inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md opacity-75 transition-opacity group-hover/item:opacity-100"
              :aria-label="`Actions for ${entry.name}`" @click.stop>
              <MoreHorizontal class="h-3.5 w-3.5" />
            </button>
          </UiDropdownMenuTrigger>

          <UiDropdownMenuContent align="end" class="w-40">
            <UiDropdownMenuItem @select="handleOpenRename(entry)">
              <Pencil class="mr-2 h-3.5 w-3.5" />
              <span>Rename</span>
            </UiDropdownMenuItem>

            <UiDropdownMenuSeparator />

            <UiDropdownMenuItem class="text-destructive focus:text-destructive" @select="handleDelete(entry)">
              <Trash2 class="mr-2 h-3.5 w-3.5" />
              <span>Delete</span>
            </UiDropdownMenuItem>
          </UiDropdownMenuContent>
        </UiDropdownMenu>
      </div>
    </component>
  </component>
</template>
