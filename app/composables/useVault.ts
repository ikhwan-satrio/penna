import type { SearchItem } from "~/types/search"
import type { FileEntry } from "~/types/vault"

function toErrorMessage(error: unknown) {
  if (typeof error === "string") return error
  if (error instanceof Error) return error.message
  return "An unknown error occurred"
}

async function invokeTauri<T>(command: string, args?: Record<string, unknown>) {
  const { invoke } = await import("@tauri-apps/api/core")
  return invoke<T>(command, args)
}

function flattenFiles(entries: FileEntry[]): FileEntry[] {
  return entries.flatMap((entry) => (entry.is_dir ? flattenFiles(entry.children ?? []) : [entry]))
}

function baseName(path: string): string {
  return path.split(/[\\/]/).filter(Boolean).pop() ?? path
}

function findEntry(entries: FileEntry[], path: string): FileEntry | null {
  for (const entry of entries) {
    if (entry.path === path) return entry

    if (entry.is_dir) {
      const match = findEntry(entry.children ?? [], path)
      if (match) return match
    }
  }

  return null
}

export function useVault() {
  const { isTauri, isMobilePlatform, loadPlatform } = useTauri()

  const vaultPath = useState<string | null>("penna:vault-path", () => null)
  const fileTree = useState<FileEntry[]>("penna:file-tree", () => [])
  const loading = useState<boolean>("penna:loading", () => false)
  const error = useState<string | null>("penna:error", () => null)

  const vaultName = computed(() => {
    if (!vaultPath.value) return null
    return baseName(vaultPath.value)
  })

  const noteCount = computed(() => flattenFiles(fileTree.value).length)

  function assertDesktop() {
    if (!isTauri.value) {
      throw new Error("Vault access is only available in the desktop app.")
    }
  }

  async function refresh() {
    if (!isTauri.value) return

    loading.value = true
    error.value = null

    try {
      const path = await invokeTauri<string | null>("get_vault_path")
      vaultPath.value = path
      fileTree.value = path ? await invokeTauri<FileEntry[]>("get_file_tree") : []
    } catch (cause) {
      error.value = toErrorMessage(cause)
    } finally {
      loading.value = false
    }
  }

  async function chooseVaultInApp(): Promise<string | null> {
    const dialog = useDialogSearchStore()
    const existing = await invokeTauri<string[]>("list_vaults")

    const picked = await dialog.openWith({
      placeholder: "Type a name to create a vault, or pick one below",
      emptyText: "No matching vaults. Type a name to create one.",
      onSearch(rawQuery) {
        const query = rawQuery.trim()
        const needle = query.toLowerCase()

        const items: SearchItem[] = existing
          .map((path) => ({ path, name: baseName(path) }))
          .filter(({ name }) => !needle || name.toLowerCase().includes(needle))
          .map(({ path, name }) => ({
            id: path,
            title: name,
            subtitle: path,
            group: "Vault",
            icon: "lucide:folder",
          }))

        const alreadyExists = existing.some((path) => baseName(path).toLowerCase() === needle)

        if (query && !alreadyExists) {
          items.unshift({
            id: `create:${query}`,
            title: query,
            subtitle: "Create a new vault with this name",
            group: "New",
            icon: "lucide:folder-plus",
            meta: { action: "create", name: query },
          })
        }

        return items
      },
    })

    if (!picked) return null

    const meta = picked.meta
    const shouldCreate = meta !== undefined && meta.action === "create"
    const path = shouldCreate
      ? await invokeTauri<string>("create_vault", { name: String(meta?.name ?? "") })
      : picked.id

    await invokeTauri("set_vault_path", { path })
    await refresh()
    return error.value ? null : vaultPath.value
  }

  async function chooseVault(): Promise<string | null> {
    if (!isTauri.value) {
      error.value = "The folder picker is only available in the desktop app."
      return null
    }

    error.value = null

    try {
      await loadPlatform()

      if (isMobilePlatform.value) {
        return await chooseVaultInApp()
      }

      const { open } = await import("@tauri-apps/plugin-dialog")
      const selected = await open({
        directory: true,
        multiple: false,
        title: "Choose a notes vault folder",
      })

      if (typeof selected !== "string") return null

      await invokeTauri("set_vault_path", { path: selected })
      await refresh()
      return error.value ? null : vaultPath.value
    } catch (cause) {
      error.value = toErrorMessage(cause)
      return null
    }
  }

  async function readNote(path: string): Promise<string> {
    assertDesktop()
    return invokeTauri<string>("read_file", { relativePath: path })
  }

  async function writeNote(path: string, content: string): Promise<void> {
    assertDesktop()
    await invokeTauri("write_file", { relativePath: path, content })
  }

  function uniqueNoteName(baseName: string, parentPath = ""): string {
    const sanitized = baseName.trim().replace(/[\\/:*?"<>|]/g, "-") || "Untitled"
    const stem = sanitized.replace(/\.md$/i, "")
    const siblings = parentPath
      ? (findEntry(fileTree.value, parentPath)?.children ?? [])
      : fileTree.value
    const existing = new Set(
      siblings.filter((entry) => !entry.is_dir).map((entry) => entry.name.toLowerCase()),
    )

    let candidate = `${stem}.md`
    let index = 2

    while (existing.has(candidate.toLowerCase())) {
      candidate = `${stem} ${index}.md`
      index += 1
    }

    return candidate
  }

  async function createNote(
    baseName = "Untitled",
    initialContent = "",
    parentPath = "",
  ): Promise<FileEntry> {
    assertDesktop()
    if (!vaultPath.value) throw new Error("Open a vault first.")

    const name = uniqueNoteName(baseName, parentPath)
    const relativePath = parentPath ? `${parentPath}/${name}` : name
    await writeNote(relativePath, initialContent)
    await refresh()

    return (
      findEntry(fileTree.value, relativePath) ?? {
        name,
        path: relativePath,
        is_dir: false,
      }
    )
  }

  async function createFolder(relativePath: string): Promise<void> {
    assertDesktop()
    await invokeTauri("create_folder", { relativePath })
    await refresh()
  }

  async function moveEntry(oldPath: string, newPath: string): Promise<void> {
    assertDesktop()
    await invokeTauri("move_file", { oldPath, newPath })
    await refresh()
  }

  return {
    isTauri,
    vaultPath,
    vaultName,
    fileTree,
    loading,
    error,
    noteCount,
    refresh,
    chooseVault,
    readNote,
    writeNote,
    createNote,
    createFolder,
    moveEntry,
  }
}
