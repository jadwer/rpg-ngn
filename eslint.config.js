import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import { visibleSentence, visibleText } from './eslint.visible-text.js'

/**
 * Regla de dependencias del ADR (docs/11, D8): ningun package bajo packages/
 * importa React, Next, Expo ni modulos de Node. Lo que necesite I/O recibe
 * una interfaz (por ejemplo FileSource en @rpg-ngn/content) y la
 * implementacion vive en tools/* o apps/*.
 */
const platformImports = [
  { group: ['node:*', 'fs', 'fs/promises', 'path', 'crypto', 'os', 'child_process', 'url', 'stream', 'util'], message: 'packages/* no importa modulos de Node; recibe una interfaz.' },
  { group: ['react', 'react/*', 'react-dom', 'react-dom/*', 'react-native', 'react-native/*'], message: 'packages/* no importa React.' },
  { group: ['next', 'next/*', 'expo', 'expo-*', 'expo/*'], message: 'packages/* no importa Next ni Expo.' },
]

/** /mundos/formato se escribe entera una vez por idioma, con ejemplos que se copian: no pasa por t(). */
const worldFormat = ['apps/web/src/components/world-format/WorldFormat{Es,En}.tsx', 'apps/web/src/lib/world-format.ts']

const rpg = { rules: { 'visible-text': visibleText, 'visible-sentence': visibleSentence } }

export default tseslint.config(
  {
    ignores: ['**/dist/**', '**/node_modules/**', '**/coverage/**', '**/.expo/**', '**/.next/**', '**/.next-*/**', 'apps/web/next-env.d.ts', 'apps/sheets/**', '.playwright-mcp/**', '.claude/**', 'apps/mobile/plugins/**'],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['packages/*/src/**/*.ts'],
    ignores: ['packages/*/src/**/*.test.ts', 'packages/*/src/**/*.test-helpers.ts', 'packages/*/scripts/**'],
    rules: {
      'no-restricted-imports': ['error', { patterns: platformImports }],
    },
  },
  {
    // Los archivos con metadatos para buscadores y el manifiesto son estaticos: Next los arma sin saber quien mira.
    files: ['apps/web/src/**/*.{ts,tsx}', 'packages/{api-client,ui-logic}/src/**/*.ts'],
    ignores: ['**/*.test.ts', 'apps/web/src/generated/**', 'apps/web/src/app/{terminos,privacidad}/**', 'apps/web/src/app/{layout,guia/page,mundos/formato/page}.tsx', 'apps/web/src/app/manifest.ts', ...worldFormat],
    plugins: { rpg },
    rules: {
      'rpg/visible-sentence': ['error', { allow: ['Ad Astra Mentis', 'Bearer …', 'Anthropic (Claude)'] }],
    },
  },
  {
    // Los textos legales van solo en español: esa es la version que obliga.
    files: ['apps/web/src/**/*.tsx'],
    ignores: ['apps/web/src/app/terminos/**', 'apps/web/src/app/privacidad/**', ...worldFormat],
    plugins: { rpg },
    rules: {
      'rpg/visible-text': ['error', { allow: ['Ad Astra Mentis', 'Worlds born from imagination', 'Docs', 'GitHub'] }],
    },
  },
  {
    rules: {
      '@typescript-eslint/consistent-type-imports': ['error', { prefer: 'type-imports' }],
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
)
