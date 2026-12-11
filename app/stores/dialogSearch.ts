import { defineStore } from "pinia"
import type { SearchConfig, SearchItem } from "~/types/search"

export const useDialogSearchStore = defineStore("dialog-search", () => {
  const isOpen = ref(false)
  const query = ref("")
  const items = ref<SearchItem[]>([])
  const activeIndex = ref(0)
  const isLoading = ref(false)
  const placeholder = ref("Type a command or search...")
  const emptyText = ref("No results found.")

  let onSelectHandler: ((item: SearchItem) => void) | null = null
  let onSearchHandler: ((query: string) => SearchItem[] | Promise<SearchItem[]>) | null = null
  let requestId = 0
  let resolver: ((item: SearchItem | null) => void) | null = null

  const activeItem = computed(() => items.value[activeIndex.value] ?? null)

  const filteredItems = computed(() => {
    if (onSearchHandler) return items.value

    const needle = query.value.trim().toLowerCase()
    if (!needle) return items.value

    return items.value.filter(
      (item) =>
        item.title.toLowerCase().includes(needle) ||
        item.subtitle?.toLowerCase().includes(needle) ||
        item.group?.toLowerCase().includes(needle),
    )
  })

  async function runSearch(value: string) {
    const handler = onSearchHandler
    if (!handler) return

    const currentRequest = ++requestId
    isLoading.value = true

    try {
      const nextItems = await handler(value)
      if (currentRequest === requestId) {
        items.value = nextItems
      }
    } catch {
      if (currentRequest === requestId) {
        items.value = []
      }
    } finally {
      if (currentRequest === requestId) {
        isLoading.value = false
      }
    }
  }

  watch(query, (value) => {
    activeIndex.value = 0
    void runSearch(value)
  })

  function toggle() {
    isOpen.value = !isOpen.value
  }

  function moveActive(delta: number) {
    const total = filteredItems.value.length
    if (total === 0) return

    activeIndex.value = (activeIndex.value + delta + total) % total
  }

  function settle(result: SearchItem | null) {
    const resolve = resolver
    resolver = null
    resolve?.(result)
  }

  function selectItem(item?: SearchItem) {
    const target = item ?? filteredItems.value[activeIndex.value]
    if (!target) return

    const handler = onSelectHandler
    settle(target)
    isOpen.value = false
    requestId += 1
    handler?.(target)
  }

  async function openWith(config: SearchConfig): Promise<SearchItem | null> {
    settle(null)
    onSelectHandler = config.onSelect ?? null

    const searchHandler = config.onSearch ?? null
    const queryChanged = query.value !== ""

    onSearchHandler = null
    query.value = ""
    activeIndex.value = 0
    placeholder.value = config.placeholder ?? "Search..."
    emptyText.value = config.emptyText ?? "No results found."
    items.value = config.items ?? []

    const pending = new Promise<SearchItem | null>((resolve) => {
      resolver = resolve
    })

    isOpen.value = true
    onSearchHandler = searchHandler

    if (searchHandler) {
      if (queryChanged) {
        isLoading.value = true
      } else {
        await runSearch("")
      }
    }

    return pending
  }

  function close() {
    isOpen.value = false
    requestId += 1
    settle(null)
  }

  return {
    isOpen,
    query,
    items,
    filteredItems,
    activeIndex,
    activeItem,
    isLoading,
    placeholder,
    emptyText,
    moveActive,
    selectItem,
    openWith,
    close,
    toggle,
  }
})
