import tseslint from "typescript-eslint";
import globals from "globals";
export default tseslint.config(
  {
    ignores: [
      "dist/**",
      "node_modules/**",
      "data/**",
      "screens/**",
      ".vscode/**",
    ],
  },
  ...tseslint.configs.recommended,
  { languageOptions: { globals: globals.node } },
);
