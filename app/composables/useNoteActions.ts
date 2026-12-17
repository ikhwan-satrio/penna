import { toast } from "vue-sonner"
import { useTabsStore } from "~/stores/tabs"
import { useWorkspaceStore } from "~/stores/workspace"
import type { SearchItem } from "~/types/search"
import type { FileEntry } from "~/types/vault"
import type { NoteViewMode } from "~/types/workspace"

function errorMessage(cause: unknown): string {
  if (cause instanceof Error) return cause.message
  if (typeof cause === "string") return cause
  return "An unknown error occurred"
}

function subtitleFor(path: string): string {
  return normalizePath(path).split("/").filter(Boolean).join(" / ")
}

function normalizePath(path: string): string {
  return path.replaceAll("\\", "/")
}

function flattenFileEntries(entries: FileEntry[]): FileEntry[] {
  return entries.flatMap((entry) =>
    entry.is_dir ? flattenFileEntries(entry.children ?? []) : [entry],
  )
}

function collectFolderPaths(entries: FileEntry[], acc: string[] = []): string[] {
  for (const entry of entries) {
    if (!entry.is_dir) continue
    acc.push(entry.path)
    collectFolderPaths(entry.children ?? [], acc)
  }
  return acc
}

export function useNoteActions() {
  const tabsStore = useTabsStore()
  const workspaceStore = useWorkspaceStore()
  const vault = useVault()
  const colorMode = useColorMode()
  const dialog = useDialogSearchStore()

  async function openNote(entry: FileEntry) {
    if (entry.is_dir) return

    const existing = tabsStore.tabs.find((tab) => tab.id === entry.path)
    if (existing) {
      tabsStore.setActiveTab(existing.id)
      return
    }

    try {
      const content = await vault.readNote(entry.path)
      tabsStore.openTab({
        id: entry.path,
        title: entry.name,
        subtitle: subtitleFor(entry.path),
        componentKey: "note",
        props: {
          filePath: entry.path,
          initialContent: content,
        },
      })
    } catch (cause) {
      toast.error(errorMessage(cause))
    }
  }

  async function grepNotes() {
    if (!vault.vaultPath.value) {
      toast.info("Open a vault first.")
      return
    }

    const files = flattenFileEntries(vault.fileTree.value)

    const fileContents = await Promise.all(
      files.map(async (file) => {
        try {
          const content = await vault.readNote(file.path)
          return { file, lines: content.split(/\r?\n/) }
        } catch {
          return { file, lines: [] }
        }
      }),
    )

    await dialog.openWith({
      placeholder: "Search words across all notes...",
      emptyText: "Type a word to search across notes.",
      onSearch(rawQuery) {
        const terms = rawQuery.trim().toLowerCase().split(/\s+/).filter(Boolean)

        if (terms.length === 0) return []

        const results: SearchItem[] = []
        const MAX_RESULTS = 100

        for (const { file, lines } of fileContents) {
          for (let i = 0; i < lines.length; i++) {
            const lineText = lines[i] ?? ""
            const lowerLine = lineText.toLowerCase()

            const isMatch = terms.every((term) => lowerLine.includes(term))
            if (!isMatch) continue

            results.push({
              id: `${file.path}:${i + 1}`,
              title: lineText.trim() || "(Empty line)",
              subtitle: `${subtitleFor(file.path)} : Line ${i + 1}`,
              group: "Grep",
              icon: "lucide:file-search",
              meta: {
                entry: file,
                line: i + 1,
              },
            })

            if (results.length >= MAX_RESULTS) return results
          }
        }

        return results
      },
      async onSelect(item) {
        const entry = item.meta?.entry as FileEntry | undefined
        if (!entry) return

        await openNote(entry)
      },
    })
  }

  async function searchFile() {
    if (!vault.vaultPath.value) {
      toast.info("Open a vault first.")
      return
    }

    const files = flattenFileEntries(vault.fileTree.value)

    const items: SearchItem[] = files.map((file) => ({
      id: file.path,
      title: file.name,
      subtitle: subtitleFor(file.path),
      group: "Files",
      icon: "lucide:file-text",
      meta: { entry: file },
    }))

    await dialog.openWith({
      placeholder: "Search files in vault...",
      emptyText: files.length === 0 ? "No files in vault." : "No matching files.",
      items,
      onSelect(item) {
        const entry = item.meta?.entry as FileEntry | undefined
        if (entry) {
          void openNote(entry)
        }
      },
    })
  }

  async function openVault() {
    const previous = vault.vaultPath.value
    const picked = await vault.chooseVault()

    if (vault.error.value) {
      toast.error(vault.error.value)
      return
    }

    if (picked && picked !== previous) {
      tabsStore.reset()
      toast.success(`Opened vault "${vault.vaultName.value ?? picked}"`)
    }
  }

  async function refreshVault() {
    await vault.refresh()

    if (vault.error.value) {
      toast.error(vault.error.value)
      return
    }

    if (!vault.vaultPath.value) {
      toast.info("Open a vault first.")
      return
    }

    toast.success("Vault refreshed")
  }

  async function newNote(parentPath?: string) {
    if (!vault.vaultPath.value) {
      await openVault()
      if (!vault.vaultPath.value) return
    }

    try {
      const entry = await vault.createNote("Untitled", "", parentPath)
      await openNote(entry)
      toast.success(`Created ${entry.path}`)
    } catch (cause) {
      toast.error(errorMessage(cause))
    }
  }

  async function moveEntry(entry: FileEntry) {
    if (!vault.vaultPath.value) return

    const source = normalizePath(entry.path)
    const selfPrefix = entry.is_dir ? `${source}/` : ""
    const folders = collectFolderPaths(vault.fileTree.value)

    const picked = await dialog.openWith({
      placeholder: "Type a destination folder...",
      emptyText: "No matching folder.",
      onSearch(rawQuery) {
        const needle = rawQuery.trim().toLowerCase()
        const items: SearchItem[] = [
          {
            id: "",
            title: "Vault root",
            subtitle: vault.vaultPath.value ?? "",
            group: "Destination",
            icon: "lucide:folder",
            meta: { dest: "" },
          },
        ]

        for (const folder of folders) {
          const path = normalizePath(folder)
          if (selfPrefix && (path === source || path.startsWith(selfPrefix))) continue
          if (needle && !path.toLowerCase().includes(needle)) continue

          items.push({
            id: path,
            title: path.split("/").filter(Boolean).pop() ?? path,
            subtitle: path,
            group: "Folder",
            icon: "lucide:folder",
            meta: { dest: path },
          })
        }

        return items
      },
    })

    if (!picked) return

    const dest = String(picked.meta?.dest ?? "")
    const newPath = dest ? `${dest}/${entry.name}` : entry.name
    if (newPath === entry.path) return

    try {
      await vault.moveEntry(entry.path, newPath)
      tabsStore.remapTabPath(entry.path, newPath)
      toast.success(`Moved ${entry.name} to ${dest || "vault root"}`)
    } catch (cause) {
      toast.error(errorMessage(cause))
    }
  }

  async function newFolder(parentPath?: string) {
    if (!vault.vaultPath.value) {
      await openVault()
      if (!vault.vaultPath.value) return
    }

    const picked = await dialog.openWith({
      placeholder: "Type a folder name...",
      emptyText: "Type a name, then select it to create the folder.",
      onSearch(rawQuery) {
        const name = rawQuery.trim()
        if (!name) return []

        return [
          {
            id: `create-folder:${name}`,
            title: name,
            subtitle: parentPath ? `Create inside ${parentPath}` : "Create at vault root",
            group: "New",
            icon: "lucide:folder-plus",
            meta: { action: "create", name },
          },
        ]
      },
    })

    const name = String(picked?.meta?.name ?? "").trim()
    if (!picked?.meta || !name) return

    if (/[\\/]/.test(name) || name === "." || name === "..") {
      toast.error("Folder name cannot contain slashes.")
      return
    }

    try {
      await vault.createFolder(parentPath ? `${parentPath}/${name}` : name)
    } catch (cause) {
      toast.error(errorMessage(cause))
    }
  }

  async function saveActiveNote() {
    if (tabsStore.activeTab?.componentKey !== "note") return

    try {
      await tabsStore.saveActiveTab()
      toast.success("Note saved")
    } catch (cause) {
      toast.error(errorMessage(cause))
    }
  }

  async function closeActiveTab() {
    if (tabsStore.activeTabId) {
      await tabsStore.closeTab(tabsStore.activeTabId)
    }
  }

  function nextTab() {
    tabsStore.nextTab()
  }

  function previousTab() {
    tabsStore.prevTab()
  }

  function openSettings() {
    tabsStore.openTab({
      id: "settings",
      title: "Settings",
      subtitle: "workspace / settings",
      componentKey: "settings",
    })
  }

  function openWelcome() {
    tabsStore.openTab({
      id: "welcome",
      title: "Welcome",
      subtitle: "workspace / welcome",
      componentKey: "welcome",
    })
  }

  function setViewMode(mode: NoteViewMode) {
    workspaceStore.setViewMode(mode)
  }

  function toggleSplit() {
    workspaceStore.toggleSplit()
  }

  function toggleSplitDirection() {
    workspaceStore.toggleSplitDirection()
  }

  function toggleTheme() {
    colorMode.preference = colorMode.value === "dark" ? "light" : "dark"
  }

  return {
    openVault,
    refreshVault,
    openNote,
    newNote,
    newFolder,
    moveEntry,
    saveActiveNote,
    closeActiveTab,
    nextTab,
    previousTab,
    openSettings,
    openWelcome,
    setViewMode,
    toggleSplit,
    toggleSplitDirection,
    toggleTheme,
    searchFile,
    grepNotes,
  }
}
