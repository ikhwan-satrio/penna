<script setup lang="ts">
import {
  buildWikiSuggestionsFromTree,
  useCodemirror,
} from "~/composables/useCodemirror.client"

const props = defineProps<{
  filePath?: string
}>()

const model = defineModel<string>({ default: "" })
const editorContainer = useTemplateRef<HTMLElement>("editorContainer")

const { fileTree } = useVault()
const colorMode = useColorMode()
const isDark = computed(() => colorMode.value === "dark")

const wikiSuggestions = computed(() =>
  buildWikiSuggestionsFromTree(fileTree.value, props.filePath),
)

const { setDoc } = useCodemirror(editorContainer, {
  initialDoc: () => model.value ?? "",
  dark: isDark,
  getWikiSuggestions: () => wikiSuggestions.value,
  onChange(value) {
    if (value !== model.value) {
      model.value = value
    }
  },
})

watch(
  model,
  (nextDoc) => {
    setDoc(nextDoc ?? "")
  },
  { immediate: true },
)
</script>

<template>
  <div ref="editorContainer" class="h-full w-full overflow-hidden" />
</template>
