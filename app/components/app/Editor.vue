<script setup lang="ts">
import {
  useCodemirror,
  type WikiCompletionItem,
} from "~/composables/useCodemirror.client"

const props = withDefaults(
  defineProps<{
    wikiSuggestions?: WikiCompletionItem[]
  }>(),
  {
    wikiSuggestions: () => [],
  },
)

const model = defineModel<string>({ default: "" })
const containerRef = useTemplateRef<HTMLElement>("editorContainer")
const colorMode = useColorMode()

const isDark = computed(() => colorMode.value === "dark")

const { setDoc } = useCodemirror(containerRef, {
  initialDoc: model.value,
  dark: isDark,
  getWikiSuggestions: () => props.wikiSuggestions,
  onChange(value) {
    if (value !== model.value) {
      model.value = value
    }
  },
})

watch(model, (value) => setDoc(value ?? ""), { immediate: true })
</script>

<template>
  <div
    ref="editorContainer"
    class="h-full min-h-0 w-full overflow-hidden"
  />
</template>
