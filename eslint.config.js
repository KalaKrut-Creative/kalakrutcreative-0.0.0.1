import globals from "globals";
import tseslint from "typescript-eslint";
import pluginReactConfig from "eslint-plugin-react/configs/recommended.js";
import reactHooks from "eslint-plugin-react-hooks";

export default tseslint.config(
  ...tseslint.configs.recommended,
  {
    ignores: [
      "dist/**",
      "**/errors.tsx",
      "server/src/generated/**",
      "artifacts/**",
      "cache/**",
      "home/**",
      "*.config.js",
      "*.config.cjs",
      "scripts/deploy.cjs",
      "hardhat.config.cjs",
      "deployment.test.cjs",
      "test/deployment.test.cjs",
      "types.ts",
    ],
  },
  {
    files: ["**/*.{js,cjs,mjs}"],
    rules: {
      "@typescript-eslint/no-require-imports": "off",
      "@typescript-eslint/no-unused-vars": "off",
    },
  },
  {
    files: ["**/*.{jsx,tsx}"],
    ...pluginReactConfig,
    plugins: {
      ...pluginReactConfig.plugins,
      "react-hooks": reactHooks,
    },
    settings: {
      react: {
        version: "detect",
      },
    },
    rules: {
      ...pluginReactConfig.rules,
      "react/react-in-jsx-scope": "off",
      "react/prop-types": "off",
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",
    },
  },
  {
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
    },
  }
);
