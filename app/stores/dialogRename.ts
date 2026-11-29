import { invoke } from "@tauri-apps/api/core"
import type { FileEntry } from "~/types/vault"

export interface RenameResult {
  entry: FileEntry
  oldPath: string
  newPath: string
}

type RenameSuccessCallback = (result: RenameResult) => void | Promise<void>

function buildRenamedRelativePath(oldPath: string, rawInput: string): string {
  const trimmed = rawInput.trim()
  const hasExt = /\.(md|markdown|txt)$/i.test(trimmed)
  const targetName = hasExt ? trimmed : `${trimmed}.md`

  const normalized = oldPath.replace(/\\/g, "/")
  const lastSlash = normalized.lastIndexOf("/")
  const dir = lastSlash >= 0 ? normalized.slice(0, lastSlash + 1) : ""

  return `${dir}${targetName}`
}

export const useRenameDialogStore = defineStore("renameDialog", () => {
  const isOpen = ref(false)
  const target = ref<FileEntry | null>(null)
  const input = ref("")
  const error = ref<string | null>(null)
  const isSubmitting = ref(false)

  let onSuccessCallback: RenameSuccessCallback | null = null

  function open(entry: FileEntry, onSuccess?: RenameSuccessCallback) {
    target.value = entry
    input.value = entry.name.replace(/\.(md|markdown|txt)$/i, "")
    error.value = null
    isSubmitting.value = false
    onSuccessCallback = onSuccess ?? null
    isOpen.value = true
  }

  function close() {
    if (isSubmitting.value) return
    isOpen.value = false
    target.value = null
    input.value = ""
    error.value = null
    onSuccessCallback = null
  }

  function setOpen(nextOpen: boolean) {
    if (!nextOpen) {
      close()
    } else if (target.value) {
      isOpen.value = true
    }
  }

  function clearError() {
    error.value = null
  }

  async function submit() {
    const entry = target.value
    if (!entry || isSubmitting.value) return

    const trimmed = input.value.trim()
    if (!trimmed) {
      error.value = "Nama file tidak boleh kosong."
      return
    }

    const newPath = buildRenamedRelativePath(entry.path, trimmed)
    if (newPath === entry.path) {
      close()
      return
    }

    isSubmitting.value = true
    error.value = null

    try {
      await invoke("rename_file", {
        oldPath: entry.path,
        newPath,
      })

      const callback = onSuccessCallback
      const payload: RenameResult = {
        entry,
        oldPath: entry.path,
        newPath,
      }

      isSubmitting.value = false
      isOpen.value = false
      target.value = null
      input.value = ""
      onSuccessCallback = null

      await callback?.(payload)
    } catch (err) {
      isSubmitting.value = false
      error.value =
        err instanceof Error
          ? err.message
          : String(err || "Gagal mengubah nama file.")
    }
  }

  return {
    isOpen,
    target,
    input,
    error,
    isSubmitting,
    open,
    close,
    setOpen,
    clearError,
    submit,
  }
})
