<script setup lang="ts">
import { useSidebar } from "~/components/ui/sidebar"
import { useDialogSearchStore } from "~/stores/dialogSearch"
import { useDialogStore } from "~/stores/dialogs"
import { useRenameDialogStore } from "~/stores/dialogRename"
import type { RenameResult } from "~/stores/dialogRename"
import { useTabsStore } from "~/stores/tabs"
import type { FileEntry } from "~/types/vault"

const { vaultPath, vaultName, fileTree, loading, error, noteCount } = useVault()
const { openVault, refreshVault, openNote, newNote, newFolder, openSettings } = useNoteActions()
const { isMobile, open, openMobile, setOpen, setOpenMobile } = useSidebar()
const tabsStore = useTabsStore()

const confirmDialog = useDialogStore()
const renameDialog = useRenameDialogStore()
const searchDialog = useDialogSearchStore()

const search = ref("")

const filteredTree = computed(() => filterTree(fileTree.value, search.value))

function filterTree(entries: FileEntry[], query: string): FileEntry[] {
  const needle = query.trim().toLowerCase()
  if (!needle) return entries

  return entries.flatMap((entry) => {
    if (entry.is_dir) {
      const children = filterTree(entry.children ?? [], needle)
      if (children.length || entry.name.toLowerCase().includes(needle)) {
        return [{ ...entry, children }]
      }
      return []
    }

    return entry.name.toLowerCase().includes(needle) ? [entry] : []
  })
}

function dismissMobileSidebar() {
  if (isMobile.value && openMobile.value) setOpenMobile(false)
}

function dismissSidebar() {
  if (isMobile.value) {
    dismissMobileSidebar()
    return
  }

  if (open.value) setOpen(false)
}

function runAndDismiss(action: () => void | Promise<void>) {
  dismissMobileSidebar()
  void action()
}

function onOpen(entry: FileEntry) {
  dismissMobileSidebar()
  void openNote(entry)
}

function onEntryRenamed(payload: RenameResult) {
  tabsStore.remapTabPath(payload.oldPath, payload.newPath)
}

function onEntryDeleted(entry: FileEntry) {
  void tabsStore.closeTabsUnder(entry.path)
}

function onNewNote(parentPath: string) {
  runAndDismiss(() => newNote(parentPath))
}

watch(
  () => confirmDialog.isOpen || renameDialog.isOpen || searchDialog.isOpen,
  (anyOpen) => {
    if (anyOpen) dismissSidebar()
  },
)
</script>

<template>
  <UiSidebar collapsible="icon">
    <UiSidebarHeader>
      <UiSidebarMenu>
        <UiSidebarMenuItem>
          <UiSidebarMenuButton size="lg" tooltip="Open vault" @click="runAndDismiss(openVault)">
            <div
              class="bg-primary text-primary-foreground flex aspect-square size-8 shrink-0 items-center justify-center rounded-lg"
            >
              <Icon name="lucide:feather" class="size-4" />
            </div>
            <div
              class="grid flex-1 text-left text-sm leading-tight group-data-[collapsible=icon]:hidden"
            >
              <span class="truncate font-semibold">penna</span>
              <span class="text-muted-foreground truncate text-xs">
                {{ vaultName ?? "No vault open" }}
              </span>
            </div>
            <Icon
              name="lucide:folder-open"
              class="ml-auto size-4 group-data-[collapsible=icon]:hidden"
            />
          </UiSidebarMenuButton>
        </UiSidebarMenuItem>
      </UiSidebarMenu>

      <div class="group-data-[collapsible=icon]:hidden">
        <div class="relative">
          <Icon
            name="lucide:search"
            class="text-muted-foreground pointer-events-none absolute top-1/2 left-2 size-4 -translate-y-1/2"
          />
          <UiInput
            v-model="search"
            placeholder="Search notes..."
            class="h-11 pl-8"
            :disabled="!vaultPath"
          />
        </div>
      </div>
    </UiSidebarHeader>

    <UiSidebarSeparator />

    <UiSidebarContent>
      <UiSidebarGroup class="group-data-[collapsible=icon]:hidden">
        <UiSidebarGroupLabel class="justify-between">
          <span>Notes</span>
          <span
            v-if="vaultPath"
            class="text-muted-foreground font-normal tabular-nums group-data-[collapsible=icon]:hidden"
          >
            {{ noteCount }}
          </span>
        </UiSidebarGroupLabel>

        <UiSidebarGroupContent>
          <AppFileTree
            v-if="filteredTree.length"
            :entries="filteredTree"
            @open="onOpen"
            @rename="onEntryRenamed"
            @delete="onEntryDeleted"
            @new-note="onNewNote"
          />

          <div v-else-if="loading" class="space-y-2 px-2 py-1 group-data-[collapsible=icon]:hidden">
            <div
              v-for="index in 5"
              :key="index"
              class="bg-sidebar-accent h-6 animate-pulse rounded-md"
            />
          </div>

          <p
            v-else
            class="text-muted-foreground px-2 py-6 text-center text-xs group-data-[collapsible=icon]:hidden"
          >
            {{
              vaultPath
                ? search
                  ? "No notes match your search."
                  : "This vault is empty."
                : "Open a vault to start writing."
            }}
          </p>
        </UiSidebarGroupContent>
      </UiSidebarGroup>
    </UiSidebarContent>

    <UiSidebarSeparator />

    <UiSidebarFooter>
      <UiSidebarMenu>
        <UiSidebarMenuItem>
          <UiSidebarMenuButton
            class="h-11"
            tooltip="New note"
            @click="runAndDismiss(() => newNote())"
          >
            <Icon name="lucide:plus" class="size-4" />
            <span class="group-data-[collapsible=icon]:hidden">New note</span>
          </UiSidebarMenuButton>
        </UiSidebarMenuItem>
        <UiSidebarMenuItem>
          <UiSidebarMenuButton
            class="h-11"
            tooltip="New folder"
            @click="runAndDismiss(() => newFolder())"
          >
            <Icon name="lucide:folder-plus" class="size-4" />
            <span class="group-data-[collapsible=icon]:hidden">New folder</span>
          </UiSidebarMenuButton>
        </UiSidebarMenuItem>
        <UiSidebarMenuItem>
          <UiSidebarMenuButton class="h-11" tooltip="Open vault" @click="runAndDismiss(openVault)">
            <Icon name="lucide:folder-open" class="size-4" />
            <span class="group-data-[collapsible=icon]:hidden">Open vault</span>
          </UiSidebarMenuButton>
        </UiSidebarMenuItem>
        <UiSidebarMenuItem>
          <UiSidebarMenuButton
            class="h-11"
            tooltip="Refresh vault"
            :disabled="!vaultPath || loading"
            @click="refreshVault"
          >
            <Icon name="lucide:refresh-cw" class="size-4" :class="{ 'animate-spin': loading }" />
            <span class="group-data-[collapsible=icon]:hidden">Refresh</span>
          </UiSidebarMenuButton>
        </UiSidebarMenuItem>
        <UiSidebarMenuItem>
          <UiSidebarMenuButton class="h-11" tooltip="Settings" @click="runAndDismiss(openSettings)">
            <Icon name="lucide:settings" class="size-4" />
            <span class="group-data-[collapsible=icon]:hidden">Settings</span>
          </UiSidebarMenuButton>
        </UiSidebarMenuItem>
      </UiSidebarMenu>

      <p v-if="error" class="text-destructive px-2 text-xs group-data-[collapsible=icon]:hidden">
        {{ error }}
      </p>
      <p
        v-else-if="vaultPath"
        class="text-muted-foreground px-2 text-xs group-data-[collapsible=icon]:hidden"
      >
        {{ noteCount }} {{ noteCount === 1 ? "note" : "notes" }}
      </p>
    </UiSidebarFooter>

    <UiSidebarRail />
  </UiSidebar>
</template>
