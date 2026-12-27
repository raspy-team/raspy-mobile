// 화면 리포 자동 시험 (npm test). 앱과 같은 별칭(@/)·환경변수 규칙을 쓰려고 vite 설정을 그대로 잇는다
import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config.js'

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'happy-dom',
      // 운영 주소에서 도는 것처럼 (shareRef가 우리 주소인지 origin으로 가린다)
      environmentOptions: { happyDOM: { url: 'https://matchapp.me/' } },
      include: ['src/**/*.test.ts'],
      // 시험마다 저장소·가짜 시계를 깨끗이 (한 시험이 남긴 토큰이 다음 시험의 분기를 바꾸지 않게)
      setupFiles: ['src/test/setup.ts'],
      restoreMocks: true,
      // Node 25+는 자체 localStorage(파일 없으면 undefined)를 전역에 두어 happy-dom 저장소를 가린다.
      // Vercel은 Node 26이라 12/26 미리보기에서 시험 161개가 모두 실패했다. 시험 프로세스에서만 끈다
      poolOptions: { forks: { execArgv: ['--no-experimental-webstorage'] } },
    },
  }),
)
