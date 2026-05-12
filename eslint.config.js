import globals from "globals";
import tseslint from "typescript-eslint";
import pluginReactConfig from "eslint-plugin-react/configs/recommended.js";

export default tseslint.config(
  ...tseslint.configs.recommended,
  {
    ignores: ["dist/**", "server/src/generated/**", "artifacts/**", "cache/**", "*.config.js", "*.config.cjs", "scripts/deploy.cjs", "hardhat.config.cjs", "deployment.test.cjs", "test/deployment.test.cjs"],
  },
  {
    files: ['**/*.{jsx,tsx}'],
    ...pluginReactConfig,
    settings: {
        react: {
            version: 'detect'
        }
    },
    rules: {
        ...pluginReactConfig.rules,
        "react/react-in-jsx-scope": "off",
        "react/prop-types": "off",
    }
  },
  {
      languageOptions: {
          globals: { ...globals.browser, ...globals.node },
      }
  }
);
