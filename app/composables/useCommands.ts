import { useNoteActions } from "~/composables/useNoteActions"
import { appHotkeys } from "~/lib/hotkeys"
import { useDialogSearchStore } from "~/stores/dialogSearch"
import type { Command } from "~/types/commands"
import type { SearchItem } from "~/types/search"

export function useCommands() {
  const searchStore = useDialogSearchStore()
  const actions = useNoteActions()

  const commands = computed<Command[]>(() => [
    {
      id: "command.palette",
      title: "Show command palette",
      group: "General",
      icon: "lucide:search",
      hotkey: appHotkeys["command.palette"],
      run: () => openCommandPalette(),
    },
    {
      id: "vault.open",
      title: "Open vault",
      group: "Vault",
      icon: "lucide:folder-open",
      hotkey: appHotkeys["vault.open"],
      run: () => actions.openVault(),
    },
    {
      id: "vault.refresh",
      title: "Refresh vault",
      group: "Vault",
      icon: "lucide:refresh-cw",
      hotkey: appHotkeys["vault.refresh"],
      run: () => actions.refreshVault(),
    },
    {
      id: "note.new",
      title: "New note",
      group: "Note",
      icon: "lucide:file-plus",
      hotkey: appHotkeys["note.new"],
      run: () => actions.newNote(),
    },
    {
      id: "note.save",
      title: "Save note",
      group: "Note",
      icon: "lucide:save",
      hotkey: appHotkeys["note.save"],
      run: () => actions.saveActiveNote(),
    },
    {
      id: "view.editor",
      title: "Editor view",
      group: "View",
      icon: "lucide:pencil",
      hotkey: appHotkeys["view.editor"],
      run: () => actions.setViewMode("editor"),
    },
    {
      id: "view.preview",
      title: "Preview view",
      group: "View",
      icon: "lucide:eye",
      hotkey: appHotkeys["view.preview"],
      run: () => actions.setViewMode("preview"),
    },
    {
      id: "view.toggle-split",
      title: "Toggle split view",
      group: "View",
      icon: "lucide:columns-2",
      hotkey: appHotkeys["view.toggle-split"],
      run: () => actions.toggleSplit(),
    },
    {
      id: "view.toggle-split-orientation",
      title: "Toggle split orientation",
      group: "View",
      icon: "lucide:rows-2",
      hotkey: appHotkeys["view.toggle-split-orientation"],
      run: () => actions.toggleSplitDirection(),
    },
    {
      id: "tab.close",
      title: "Close tab",
      group: "Tabs",
      icon: "lucide:x",
      hotkey: appHotkeys["tab.close"],
      run: () => actions.closeActiveTab(),
    },
    {
      id: "tab.next",
      title: "Next tab",
      group: "Tabs",
      icon: "lucide:chevron-right",
      hotkey: appHotkeys["tab.next"],
      run: () => actions.nextTab(),
    },
    {
      id: "tab.previous",
      title: "Previous tab",
      group: "Tabs",
      icon: "lucide:chevron-left",
      hotkey: appHotkeys["tab.previous"],
      run: () => actions.previousTab(),
    },
    {
      id: "theme.toggle",
      title: "Toggle theme",
      group: "General",
      icon: "lucide:sun-moon",
      hotkey: appHotkeys["theme.toggle"],
      run: () => actions.toggleTheme(),
    },
    {
      id: "settings.open",
      title: "Open settings",
      group: "General",
      icon: "lucide:settings",
      hotkey: appHotkeys["settings.open"],
      run: () => actions.openSettings(),
    },
    {
      id: "welcome.open",
      title: "Open welcome",
      group: "General",
      icon: "lucide:home",
      hotkey: appHotkeys["welcome.open"],
      run: () => actions.openWelcome(),
    },
    {
      id: "search.files",
      title: "Search files",
      group: "Search",
      icon: "lucide:search",
      hotkey: appHotkeys["search.files"],
      run: () => actions.searchFile(),
    },
    {
      id: "search.word",
      title: "Search across notes",
      group: "Search",
      icon: "lucide:search",
      hotkey: appHotkeys["search.word"],
      run: () => actions.grepNotes(),
    },
  ])

  function runCommand(command: Command) {
    const opensSearchDialog =
      command.id === "search.files" ||
      command.id === "search.word" ||
      command.id === "command.palette"

    if (!opensSearchDialog) {
      searchStore.close()
    }

    void command.run()
  }

  function openCommandPalette() {
    const items: SearchItem[] = commands.value
      .filter((cmd) => cmd.id !== "command.palette")
      .map((cmd) => ({
        id: cmd.id,
        title: cmd.title,
        group: cmd.group,
        icon: cmd.icon,
        hotkey: cmd.hotkey?.hotkey,
        meta: { command: cmd },
      }))

    void searchStore.openWith({
      placeholder: "Type a command...",
      emptyText: "No commands found.",
      items,
      onSelect(item) {
        const cmd = item.meta?.command as Command | undefined
        if (cmd) runCommand(cmd)
      },
    })
  }

  return {
    commands,
    runCommand,
    openCommandPalette,
  }
}
