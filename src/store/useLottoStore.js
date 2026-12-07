import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { generateSets } from '../utils/lottoGenerator'
import { fetchLatestRound, fetchRecentRounds, getUpcomingRound } from '../utils/lottoApi'

const useLottoStore = create(
  persist(
    (set, get) => ({
      // 생성 설정
      mode: 'balanced', // 'random' | 'stats' | 'balanced'
      excludeNums: [],
      includeNums: [],

      // 생성 결과
      generatedSets: [],
      isGenerating: false,

      // 당첨 데이터
      latestDraw: null, // 메인 화면용, 브라우저에 저장
      latestDrawFailed: false,
      recentDraws: [],
      isLoadingDraws: false,
      drawsError: null,
      lastFetchTime: null,

      // 내 번호 보관함
      savedNumbers: [],

      // 설정 변경
      setMode: (mode) => set({ mode }),
      toggleExclude: (num) =>
        set((state) => ({
          excludeNums: state.excludeNums.includes(num)
            ? state.excludeNums.filter((n) => n !== num)
            : [...state.excludeNums, num],
          includeNums: state.includeNums.filter((n) => n !== num),
        })),
      toggleInclude: (num) =>
        set((state) => ({
          includeNums: state.includeNums.includes(num)
            ? state.includeNums.filter((n) => n !== num)
            : state.includeNums.length >= 5
            ? state.includeNums
            : [...state.includeNums, num],
          excludeNums: state.excludeNums.filter((n) => n !== num),
        })),
      resetNums: () => set({ excludeNums: [], includeNums: [] }),

      // 번호 생성
      generate: () => {
        const { mode, recentDraws, excludeNums, includeNums } = get()
        set({ isGenerating: true })
        setTimeout(() => {
          const sets = generateSets(mode, recentDraws, excludeNums, includeNums, 5)
          set({ generatedSets: sets, isGenerating: false })
        }, 600)
      },

      // 최신 당첨번호 로드 (저장된 값을 먼저 보여주고 뒤에서 갱신)
      loadLatestDraw: async () => {
        set({ latestDrawFailed: false })
        try {
          const draw = await fetchLatestRound()
          const saved = get().latestDraw
          // 일시적 오류로 직전 회차가 온 경우, 저장된 최신 값을 덮어쓰지 않음
          if (!saved || draw.round >= saved.round) set({ latestDraw: draw })
        } catch (err) {
          console.error('최신 당첨번호 로드 실패:', err)
          set({ latestDrawFailed: true })
        }
      },

      // 최근 당첨 데이터 로드
      loadRecentDraws: async () => {
        const { isLoadingDraws, lastFetchTime } = get()
        if (isLoadingDraws) return
        if (lastFetchTime && Date.now() - lastFetchTime < 1000 * 60 * 60) return

        set({ isLoadingDraws: true, drawsError: null })
        try {
          const draws = await fetchRecentRounds(50)
          if (draws.length === 0) {
            set({ drawsError: 'API 응답이 없습니다. 잠시 후 다시 시도해주세요.' })
          } else {
            set({ recentDraws: draws, lastFetchTime: Date.now() })
          }
        } catch (err) {
          console.error('당첨 데이터 로드 실패:', err)
          set({ drawsError: err.message || '데이터를 불러올 수 없습니다.' })
        } finally {
          set({ isLoadingDraws: false })
        }
      },

      // 번호 저장
      saveNumbers: (numbers, mode, targetRound = getUpcomingRound()) => {
        const entry = {
          id: Date.now(),
          numbers,
          mode,
          savedAt: new Date().toISOString(),
          targetRound,
          compareRound: null,
          matchCount: null,
        }
        set((state) => ({ savedNumbers: [entry, ...state.savedNumbers] }))
      },

      // 번호 삭제
      deleteNumbers: (id) =>
        set((state) => ({
          savedNumbers: state.savedNumbers.filter((s) => s.id !== id),
        })),

      // 당첨 비교
      compareNumbers: (id, draw) => {
        set((state) => ({
          savedNumbers: state.savedNumbers.map((s) => {
            if (s.id !== id) return s
            const matchCount = s.numbers.filter((n) => draw.numbers.includes(n)).length
            // 보너스 번호는 5개 일치일 때만 등수(2등)에 영향
            const bonusMatch = matchCount === 5 && s.numbers.includes(draw.bonus)
            return {
              ...s,
              matchCount,
              bonusMatch,
              compareRound: draw.round,
              winningNumbers: draw.numbers,
              winningBonus: draw.bonus,
            }
          }),
        }))
      },
    }),
    {
      name: 'lotto-store',
      partialize: (state) => ({
        latestDraw: state.latestDraw,
        savedNumbers: state.savedNumbers,
        mode: state.mode,
        excludeNums: state.excludeNums,
        includeNums: state.includeNums,
      }),
    }
  )
)

export default useLottoStore
