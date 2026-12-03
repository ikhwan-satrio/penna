<script setup lang="ts">
import type { RenameResult } from "~/stores/dialogRename"

const emit = defineEmits<{
  renamed: [payload: RenameResult]
}>()

const renameDialog = useRenameDialogStore()

const openModel = computed({
  get: () => renameDialog.isOpen,
  set: (val: boolean) => renameDialog.setOpen(val),
})

async function handleSubmit() {
  const currentTarget = renameDialog.target
  const currentPath = currentTarget?.path

  await renameDialog.submit()

  if (!renameDialog.error && currentTarget && currentPath && !renameDialog.isOpen) {
    // Emit opsional jika ada listener langsung pada <AppRenameDialog @renamed="..." />
    const nextName = renameDialog.input.trim()
    if (nextName) {
      emit("renamed", {
        entry: currentTarget,
        oldPath: currentPath,
        newPath: currentPath,
      })
    }
  }
}
</script>

<template>
  <UiDialog v-model:open="openModel">
    <UiDialogContent class="sm:max-w-md">
      <UiDialogHeader>
        <UiDialogTitle>Rename File</UiDialogTitle>
        <UiDialogDescription>
          Masukkan nama baru untuk
          <span class="font-medium">{{ renameDialog.target?.name }}</span>.
        </UiDialogDescription>
      </UiDialogHeader>

      <form class="space-y-3" @submit.prevent="handleSubmit">
        <UiInput
          v-model="renameDialog.input"
          placeholder="Nama catatan..."
          :disabled="renameDialog.isSubmitting"
          autofocus
          @input="renameDialog.clearError()"
        />

        <p v-if="renameDialog.error" class="text-destructive text-xs">
          {{ renameDialog.error }}
        </p>

        <UiDialogFooter class="gap-2 sm:justify-end">
          <UiButton
            type="button"
            variant="outline"
            :disabled="renameDialog.isSubmitting"
            @click="renameDialog.close()"
          >
            Batal
          </UiButton>
          <UiButton type="submit" :disabled="renameDialog.isSubmitting">
            {{ renameDialog.isSubmitting ? "Menyimpan..." : "Simpan" }}
          </UiButton>
        </UiDialogFooter>
      </form>
    </UiDialogContent>
  </UiDialog>
</template>
