<script setup lang="ts">
import { useCodemirror } from "~/composables/useCodemirror.client"

const model = defineModel<string>({ default: "" })
const vault = useVault()
const containerRef = useTemplateRef<HTMLElement>("editorContainer")
const colorMode = useColorMode?.()
const isDark = computed(() => (colorMode ? colorMode.value !== "light" : true))

const { view, setDoc } = useCodemirror(containerRef, {
  initialDoc: model.value ?? "",
  dark: isDark.value,
  onChange(nextValue) {
    if (nextValue !== model.value) {
      model.value = nextValue
    }
  },
})

// Jika editor baru selesai di-mount, pastikan isinya sama dengan model terbaru
watch(view, (editor) => {
  if (editor) {
    setDoc(model.value || "")
  }
}, { immediate: true })

// Sinkronkan saat model berubah dari luar (buka file / ganti tab / reset)
watch(
  model,
  (nextValue) => {
    setDoc(nextValue || "")
  },
  { immediate: true },
)
</script>

<template>
  <div class="bg-background flex h-full min-h-0 flex-col overflow-hidden">
    <div ref="editorContainer" class="h-full min-h-0 w-full flex-1 overflow-hidden" />
  </div>
</template>
