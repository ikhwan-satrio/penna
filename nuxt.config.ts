import tailwindcss from "@tailwindcss/vite"

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  css: ["~/assets/css/main.css"],
  modules: [
    "@nuxt/fonts",
    "@nuxtjs/color-mode",
    "shadcn-nuxt",
    "@nuxtjs/mdc",
    "@pinia/nuxt",
    "@nuxt/icon/module",
    "@nuxt/eslint",
  ],
  compatibilityDate: "2025-07-15",
  ssr: false,
  nitro: { preset: "static" },
  devtools: { enabled: true },
  colorMode: {
    preference: "system",
    fallback: "dark",
    classSuffix: "",
    storageKey: "penna-color-mode",
  },
  icon: {
    clientBundle: {
      scan: true,
    },
  },
  vite: {
    plugins: [tailwindcss()],
    optimizeDeps: {
      include: [
        "@codemirror/language",
        "@codemirror/state",
        "@codemirror/view",
        "@codemirror/autocomplete",
        "@codemirror/lang-markdown",
        "@codemirror/language-data",
        "@lezer/highlight",
        "codemirror",
      ],
    },
  },
})
