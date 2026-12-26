// 장소를 정하면 바로 경기가 시작돼야 한다: 'placed'를 받을 때 바쁨이 풀려 있어야 시작(useGameStart.confirmStart)이 돈다 (12/26)
import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { mount, flushPromises } from '@vue/test-utils'

vi.mock('../../api/api', () => ({ default: { post: vi.fn(() => Promise.resolve({ data: {} })) } }))
// 시트가 쓰는 공통 오버레이가 앱 라우터를 불러온다: 라우터는 가짜로 (화면 전체를 띄우지 않게)
vi.mock('../../router/router', () => ({ default: { beforeEach: vi.fn(), afterEach: vi.fn(), back: vi.fn(), push: vi.fn(), currentRoute: { value: { fullPath: '/' } } } }))

import StartPlaceSheet from './StartPlaceSheet.vue'

function setup(fail = false) {
  const busySeen: boolean[] = []
  const busy = ref(false)
  const Parent = defineComponent({
    setup() {
      return () => h(StartPlaceSheet, {
        ref: 'sheet', busy: busy.value, game: { id: 7 },
        'onUpdate:busy': (v: boolean) => { busy.value = v },
        onPlaced: () => busySeen.push(busy.value),
      })
    },
  })
  return { wrapper: mount(Parent, { attachTo: document.body }), busy, busySeen, fail }
}

describe('경기 시작 장소 시트', () => {
  it('장소를 저장하면 바쁨을 푼 뒤에 알린다', async () => {
    const { wrapper, busy, busySeen } = setup()
    const sheet = wrapper.findComponent(StartPlaceSheet).vm as any
    sheet.searchQuery = '관악구민체육센터'
    sheet.manualRegion1 = '서울'
    sheet.manualRegion2 = '관악구'
    await nextTick()
    await sheet.submitPlace()
    await flushPromises()
    expect(busySeen).toEqual([false])
    expect(busy.value).toBe(false)
  })

  it('저장에 실패하면 알리지 않는다', async () => {
    const api = (await import('../../api/api')).default as any
    api.post.mockImplementationOnce(() => Promise.reject({ response: { data: { message: '안 돼요' } } }))
    const { wrapper, busy, busySeen } = setup()
    const sheet = wrapper.findComponent(StartPlaceSheet).vm as any
    sheet.searchQuery = '어딘가'
    await sheet.submitPlace()
    await flushPromises()
    expect(busySeen).toEqual([])
    expect(busy.value).toBe(false)
  })
})
