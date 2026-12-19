import tseslint from 'typescript-eslint'

import baseConfig from '../../eslint.config.mjs'

export default tseslint.config(
  ...baseConfig,
  { ignores: ['dist'] },
  {
    files: ['**/*.{ts,tsx,mts}'],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.json'],
        tsconfigRootDir: import.meta.dirname,
      },
    },
  }
)
