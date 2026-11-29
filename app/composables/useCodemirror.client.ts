import {
  acceptCompletion,
  autocompletion,
  closeBrackets,
  closeBracketsKeymap,
  completionKeymap,
  completionStatus,
  moveCompletionSelection,
  type Completion,
  type CompletionContext,
  type CompletionResult,
} from "@codemirror/autocomplete"
import { markdown, markdownLanguage } from "@codemirror/lang-markdown"
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language"
import { languages } from "@codemirror/language-data"
import { Compartment, EditorState, Prec } from "@codemirror/state"
import { keymap } from "@codemirror/view"
import { tags } from "@lezer/highlight"
import { vim } from "@replit/codemirror-vim"
import { EditorView, basicSetup } from "codemirror"
import {
  onBeforeUnmount,
  shallowRef,
  toValue,
  watch,
  type MaybeRefOrGetter,
} from "vue"

export interface WikiCompletionItem {
  label: string
  detail?: string
  insertValue?: string
}

export interface VaultTreeNode {
  name: string
  path: string
  isDir?: boolean
  kind?: "file" | "directory" | "folder"
  children?: VaultTreeNode[]
}

interface UseCodemirrorOptions {
  initialDoc?: string | (() => string)
  dark?: MaybeRefOrGetter<boolean>
  getWikiSuggestions?: () => WikiCompletionItem[]
  onChange?: (value: string) => void
}

const MARKDOWN_SNIPPETS: Completion[] = [
  { label: "# Heading 1", apply: "# ", type: "keyword", detail: "H1" },
  { label: "## Heading 2", apply: "## ", type: "keyword", detail: "H2" },
  { label: "### Heading 3", apply: "### ", type: "keyword", detail: "H3" },
  { label: "- [ ] Task item", apply: "- [ ] ", type: "text", detail: "Checklist" },
  { label: "``` Code block", apply: "```\n\n```", type: "keyword", detail: "Fenced code" },
  { label: "**Bold**", apply: "****", type: "keyword", detail: "Bold" },
]

export function buildWikiSuggestionsFromTree(
  nodes: readonly FileEntry[] | null | undefined,
  currentFilePath?: string,
): WikiCompletionItem[] {
  if (!Array.isArray(nodes)) return []

  const rawFiles: { name: string; normalizedPath: string }[] = []
  const nameCounts = new Map<string, number>()

  const walk = (items: readonly FileEntry[]) => {
    for (const node of items) {
      if (Array.isArray(node.children) && node.children.length > 0) {
        walk(node.children)
        continue
      }

      const isDirectory =
        "isDir" in node
          ? node.isDir === true
          : "kind" in node
            ? node.kind === "directory" || node.kind === "folder"
            : false

      if (isDirectory || !node.path.toLowerCase().endsWith(".md")) continue
      if (currentFilePath && node.path === currentFilePath) continue

      const normalizedPath = node.path.replace(/\\/g, "/").replace(/\.md$/i, "")
      const noteName = node.name.replace(/\.md$/i, "")
      const key = noteName.toLowerCase()

      nameCounts.set(key, (nameCounts.get(key) ?? 0) + 1)
      rawFiles.push({ name: noteName, normalizedPath })
    }
  }

  walk(nodes)

  return rawFiles.map(({ name, normalizedPath }) => {
    const isDuplicateName = (nameCounts.get(name.toLowerCase()) ?? 0) > 1
    return {
      label: name,
      detail: normalizedPath !== name ? normalizedPath : undefined,
      insertValue: isDuplicateName ? normalizedPath : name,
    }
  })
}

function createCompletionSource(
  getWikiSuggestions?: () => WikiCompletionItem[],
) {
  return (context: CompletionContext): CompletionResult | null => {
    // Mendukung [[query maupun [[query|alias
    const wikiMatch = context.matchBefore(/\[\[([^\]|]*)$/)

    if (wikiMatch) {
      const query = wikiMatch.text.slice(2).trim().toLowerCase()
      const items = getWikiSuggestions?.() ?? []

      const filtered = items
        .filter((item) => {
          if (!query) return true
          return (
            item.label.toLowerCase().includes(query) ||
            item.detail?.toLowerCase().includes(query)
          )
        })
        .sort((a, b) => {
          if (!query) return a.label.localeCompare(b.label)
          const aStarts = a.label.toLowerCase().startsWith(query) ? 0 : 1
          const bStarts = b.label.toLowerCase().startsWith(query) ? 0 : 1
          return aStarts - bStarts || a.label.localeCompare(b.label)
        })
        .slice(0, 40)

      const options: Completion[] = filtered.map((item) => {
        const target = item.insertValue ?? item.label

        return {
          label: item.label,
          detail: item.detail,
          type: "file",
          apply: (view, _completion, from, to) => {
            const after = view.state.sliceDoc(to, to + 2)
            const suffix = after === "]]" ? "" : "]]"
            const replacement = `${target}${suffix}`

            view.dispatch({
              changes: { from, to, insert: replacement },
              selection: { anchor: from + replacement.length },
            })
          },
        }
      })

      if (options.length === 0) return null

      return {
        from: wikiMatch.from + 2,
        options,
        validFor: /^[^\]|]*$/,
      }
    }

    const snippetMatch = context.matchBefore(
      /(?:^|\s)(#|`|-|\*)[A-Za-z0-9\s-]*$/,
    )

    if (!context.explicit && !snippetMatch) return null

    const from = snippetMatch
      ? snippetMatch.from + (snippetMatch.text.startsWith(" ") ? 1 : 0)
      : context.pos

    return {
      from,
      options: MARKDOWN_SNIPPETS,
    }
  }
}

export function createThemeExtensions(isDark: boolean) {
  const editorTheme = EditorView.theme(
    {
      "&": {
        height: "100%",
        fontSize: "14px",
        backgroundColor: "var(--background)",
        color: "var(--foreground)",
      },
      ".cm-scroller": {
        overflow: "auto",
        fontFamily: "var(--font-mono)",
        lineHeight: "1.65",
      },
      ".cm-content": {
        padding: "16px",
        caretColor: "var(--primary)",
      },
      ".cm-cursor, .cm-dropCursor": {
        borderLeftColor: "var(--primary)",
        borderLeftWidth: "2px",
      },
      "&.cm-focused .cm-selectionBackground, ::selection": {
        backgroundColor: "color-mix(in oklch, var(--primary) 18%, transparent)",
      },
      ".cm-selectionBackground": {
        backgroundColor: "color-mix(in oklch, var(--accent) 85%, transparent)",
      },
      ".cm-activeLine": {
        backgroundColor: "color-mix(in oklch, var(--muted) 45%, transparent)",
      },
      ".cm-gutters": {
        backgroundColor: "var(--background)",
        color: "var(--muted-foreground)",
        borderRight: "1px solid var(--border)",
      },
      ".cm-activeLineGutter": {
        backgroundColor: "color-mix(in oklch, var(--muted) 65%, transparent)",
        color: "var(--foreground)",
      },
      ".cm-tooltip": {
        backgroundColor: "var(--popover)",
        color: "var(--popover-foreground)",
        border: "1px solid var(--border)",
        borderRadius: "var(--radius-md)",
        fontFamily: "var(--font-mono)",
      },
      ".cm-tooltip-autocomplete ul li[aria-selected]": {
        backgroundColor: "var(--accent)",
        color: "var(--accent-foreground)",
      },
    },
    { dark: isDark },
  )

  const highlightStyle = HighlightStyle.define(
    isDark
      ? [
        { tag: tags.heading1, color: "oklch(0.76 0.14 255)", fontWeight: "700" },
        { tag: [tags.heading2, tags.heading3], color: "oklch(0.82 0.11 215)", fontWeight: "700" },
        { tag: tags.strong, color: "oklch(0.78 0.15 55)", fontWeight: "700" },
        { tag: tags.emphasis, color: "oklch(0.76 0.15 300)", fontStyle: "italic" },
        { tag: tags.link, color: "oklch(0.82 0.13 175)", textDecoration: "underline" },
        { tag: tags.url, color: "oklch(0.78 0.12 205)" },
        { tag: tags.monospace, color: "oklch(0.82 0.14 145)" },
        { tag: tags.comment, color: "var(--muted-foreground)", fontStyle: "italic" },
      ]
      : [
        { tag: tags.heading1, color: "oklch(0.45 0.18 255)", fontWeight: "700" },
        { tag: [tags.heading2, tags.heading3], color: "oklch(0.5 0.15 225)", fontWeight: "700" },
        { tag: tags.strong, color: "oklch(0.52 0.18 45)", fontWeight: "700" },
        { tag: tags.emphasis, color: "oklch(0.5 0.18 300)", fontStyle: "italic" },
        { tag: tags.link, color: "oklch(0.48 0.15 180)", textDecoration: "underline" },
        { tag: tags.url, color: "oklch(0.5 0.14 210)" },
        { tag: tags.monospace, color: "oklch(0.48 0.15 145)" },
        { tag: tags.comment, color: "var(--muted-foreground)", fontStyle: "italic" },
      ],
  )

  return [editorTheme, syntaxHighlighting(highlightStyle)]
}

export function useCodemirror(
  target: MaybeRefOrGetter<HTMLElement | null>,
  options: UseCodemirrorOptions = {},
) {
  const view = shallowRef<EditorView | null>(null)
  const themeCompartment = new Compartment()
  let pendingDoc: string | null = null
  let isApplyingExternalDoc = false

  const updateListener = EditorView.updateListener.of((update) => {
    if (update.docChanged && !isApplyingExternalDoc) {
      options.onChange?.(update.state.doc.toString())
    }
  })

  // Prioritaskan navigasi & konfirmasi popup autocomplete saat popup terbuka (terutama bersama vim())
  const activeCompletionKeymap = Prec.highest(
    keymap.of([
      {
        key: "Tab",
        run: (editor) =>
          completionStatus(editor.state) === "active"
            ? acceptCompletion(editor)
            : false,
      },
      {
        key: "Enter",
        run: (editor) =>
          completionStatus(editor.state) === "active"
            ? acceptCompletion(editor)
            : false,
      },
      {
        key: "Ctrl-n",
        run: (editor) =>
          completionStatus(editor.state) === "active"
            ? moveCompletionSelection(true)(editor)
            : false,
      },
      {
        key: "Ctrl-p",
        run: (editor) =>
          completionStatus(editor.state) === "active"
            ? moveCompletionSelection(false)(editor)
            : false,
      },
    ]),
  )

  function mountEditor(container: HTMLElement) {
    view.value?.destroy()

    const fallbackDoc =
      typeof options.initialDoc === "function"
        ? options.initialDoc()
        : (options.initialDoc ?? "")
    const doc = pendingDoc ?? fallbackDoc

    const state = EditorState.create({
      doc,
      extensions: [
        basicSetup,
        closeBrackets(),
        vim(),
        activeCompletionKeymap,
        autocompletion({
          override: [createCompletionSource(options.getWikiSuggestions)],
          activateOnTyping: true,
        }),
        keymap.of([...closeBracketsKeymap, ...completionKeymap]),
        markdown({
          base: markdownLanguage,
          codeLanguages: languages,
        }),
        EditorView.lineWrapping,
        themeCompartment.of(createThemeExtensions(toValue(options.dark ?? false))),
        updateListener,
      ],
    })

    view.value = new EditorView({
      state,
      parent: container,
    })

    pendingDoc = null
  }

  function setDoc(nextDoc: string) {
    const editor = view.value

    if (!editor) {
      pendingDoc = nextDoc
      return
    }

    const currentDoc = editor.state.doc.toString()
    if (nextDoc === currentDoc) return

    isApplyingExternalDoc = true
    try {
      editor.dispatch({
        changes: {
          from: 0,
          to: editor.state.doc.length,
          insert: nextDoc,
        },
      })
    } finally {
      isApplyingExternalDoc = false
    }
  }

  watch(
    () => toValue(target),
    (element) => {
      if (element) {
        mountEditor(element)
        return
      }

      view.value?.destroy()
      view.value = null
    },
    { flush: "post" },
  )

  watch(
    () => toValue(options.dark ?? false),
    (dark) => {
      view.value?.dispatch({
        effects: themeCompartment.reconfigure(createThemeExtensions(dark)),
      })
    },
  )

  onBeforeUnmount(() => {
    view.value?.destroy()
    view.value = null
  })

  return {
    view,
    setDoc,
  }
}
