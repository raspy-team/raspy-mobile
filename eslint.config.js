// ESLint 9 flat 설정. .vue(<script setup lang="ts">)·.ts·.js를 모두 읽는다.
// 옛 설정(eslint 7 + .eslintrc.js)은 TS를 못 읽어 오류 대부분이 Parsing error였다
import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import vue from 'eslint-plugin-vue'
import vueParser from 'vue-eslint-parser'
import globals from 'globals'
import prettier from 'eslint-config-prettier'

export default tseslint.config(
  { ignores: ['dist/**', 'android/**', 'ios/**', 'native/**', 'src/api/schema.d.ts'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...vue.configs['flat/essential'],
  {
    files: ['**/*.{js,ts,vue}'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: { ...globals.browser },
      parser: vueParser,
      parserOptions: { parser: tseslint.parser, extraFileExtensions: ['.vue'] },
    },
    rules: {
      // 화면 이름은 한 낱말(Home, Cup)을 그대로 쓴다
      'vue/multi-word-component-names': 'off',
      // 타입 검사는 vue-tsc가 맡는다. JS 화면에서 정의 안 한 이름은 scripts/check-names.mjs가 따로 찾는다
      'no-undef': 'off',
      // 안 쓰는 변수는 진짜 문제로 본다. 다만 _로 시작하는 것(일부러 버리는 인자·catch 변수)은 둔다
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' }],
      // 옛 화면과 서버 응답(타입 없는 api.js)을 다루는 곳이 많아 any를 막지 않는다. 새 코드는 client.ts 타입을 쓴다
      '@typescript-eslint/no-explicit-any': 'off',
      // 빈 catch는 "저장소가 막힌 브라우저면 넘어간다" 같은 일부러 한 처리다
      'no-empty': ['error', { allowEmptyCatch: true }],
    },
  },
  {
    files: ['scripts/**', '*.config.{js,cjs,ts}', 'vite.config.js'],
    languageOptions: { globals: { ...globals.node } },
  },
  {
    // 에이전트 D가 큰 화면을 나누는 중이라 이 두 파일은 건드리지 않는다. 합친 뒤 안 쓰는 이름을 지우고 이 줄을 뺀다
    files: ['src/views/play/AppGameView.vue', 'src/views/play/GuestPlayView.vue'],
    rules: { '@typescript-eslint/no-unused-vars': 'off' },
  },
  prettier,
)
