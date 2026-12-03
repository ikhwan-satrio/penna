// @ts-check
import prettier from "eslint-config-prettier"
import withNuxt from "./.nuxt/eslint.config.mjs"

export default withNuxt(
  {
    ignores: [
      // Generated shadcn/ui components — never modify
      "app/components/ui/**",
      // Rust / Tauri
      "src-tauri/**",
      // Dependencies & build output
      "node_modules/**",
      ".nuxt/**",
      ".output/**",
      ".nitro/**",
      ".cache/**",
      "dist/**",
    ],
  },
  // Must be last: disables ESLint rules that conflict with Prettier
  prettier,
)
