import js from "@eslint/js";
import tseslint from "@typescript-eslint/eslint-plugin";
import tsParser from "@typescript-eslint/parser";
import prettier from "eslint-config-prettier";
import vue from "eslint-plugin-vue";

export default [
  js.configs.recommended,
  ...tseslint.configs["flat/recommended"],
  ...vue.configs["flat/essential"],
  prettier,
  {
    files: ["**/*.{ts,vue}"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
    },
    rules: {
      "linebreak-style": ["error", "unix"],
      semi: ["error", "always"],
      "@typescript-eslint/no-explicit-any": "warn",
      "@typescript-eslint/no-unused-vars": "warn",
    },
  },
  {
    files: ["**/*.vue"],
    languageOptions: {
      parserOptions: { parser: tsParser },
    },
    rules: {
      "vue/script-indent": ["error", 2, { baseIndent: 1, switchCase: 1 }],
    },
  },
];
