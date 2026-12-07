import React, { useEffect, useState } from 'react'
import useLottoStore from '../store/useLottoStore'
import LottoBall from '../components/LottoBall'
import ManualEntryForm from '../components/ManualEntryForm'
import { fetchLottoRound } from '../utils/lottoApi'
import { analyzeNumbers } from '../utils/lottoGenerator'
import './MyNumbersPage.scss'

const MODE_LABELS = {
  random: '완전 랜덤',
  stats: '통계 기반',
  balanced: '균형형',
  manual: '직접 입력',
}

function SavedCard({ entry, recentDraw, onDelete, onCompare }) {
  const { numbers, mode, savedAt, matchCount, bonusMatch, compareRound, targetRound } = entry
  const info = analyzeNumbers(numbers)
  // 비교 당시의 당첨번호 기준 (이전에 저장된 비교 결과는 같은 회차일 때만 강조)
  const isSameRound = compareRound === recentDraw?.round
  const winningNums = entry.winningNumbers || (isSameRound ? recentDraw?.numbers : null) || []
  const winningBonus = entry.winningBonus ?? (isSameRound ? recentDraw?.bonus : null)

  const [copied, setCopied] = useState(false)

  const handleCopy = () => {
    navigator.clipboard.writeText(numbers.join(', ')).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    })
  }

  const dateStr = new Date(savedAt).toLocaleDateString('ko-KR', {
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit',
  })

  return (
    <div className={`saved-card ${matchCount !== null ? `match-${Math.min(matchCount, 6)}` : ''}`}>
      <div className="saved-card__header">
        <div className="saved-card__meta">
          <span className="mode-badge">{MODE_LABELS[mode] || mode}</span>
          {targetRound && <span className="round-badge">{targetRound}회용</span>}
          <span className="saved-date">{dateStr}</span>
        </div>
        <div className="saved-card__actions">
          <button className="icon-btn" onClick={handleCopy} title="복사">
            {copied ? '✓' : '📋'}
          </button>
          <button
            className="icon-btn compare-btn"
            onClick={() => onCompare(entry)}
            title={targetRound ? `${targetRound}회와 비교` : '최신 회차와 비교'}
            disabled={!targetRound && !recentDraw}
          >
            🔍
          </button>
          <button className="icon-btn delete-btn" onClick={() => onDelete(entry.id)} title="삭제">
            🗑️
          </button>
        </div>
      </div>

      <div className="saved-card__balls">
        {numbers.map((n) => (
          <LottoBall
            key={n}
            number={n}
            size="md"
            highlight={matchCount !== null && (winningNums.includes(n) || (bonusMatch && n === winningBonus))}
          />
        ))}
      </div>

      <div className="saved-card__footer">
        <div className="saved-card__info">
          <span>합: <b>{info.sum}</b></span>
          <span>홀짝: <b>{info.oddCount}:{info.evenCount}</b></span>
        </div>
        {matchCount !== null && (
          <div className={`match-result match-result--${Math.min(matchCount, 6)}`}>
            {compareRound}회 비교 · <b>{bonusMatch ? '5개 + 보너스 일치 (2등)' : `${matchCount}개 일치`}</b>
            {matchCount >= 3 && (
              <span className="match-emoji">
                {matchCount === 6 ? ' 🎉🎉🎉' : matchCount === 5 ? ' 🎊' : matchCount === 4 ? ' ✨' : ' 👍'}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default function MyNumbersPage() {
  const { savedNumbers, saveNumbers, deleteNumbers, compareNumbers, latestDraw, loadLatestDraw } = useLottoStore()
  const [confirmDeleteId, setConfirmDeleteId] = useState(null)
  const [isAdding, setIsAdding] = useState(false)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    loadLatestDraw()
  }, [loadLatestDraw])

  const handleDelete = (id) => {
    if (confirmDeleteId === id) {
      deleteNumbers(id)
      setConfirmDeleteId(null)
    } else {
      setConfirmDeleteId(id)
      setTimeout(() => setConfirmDeleteId(null), 2500)
    }
  }

  const showNotice = (message) => {
    setNotice(message)
    setTimeout(() => setNotice(''), 2500)
  }

  // 회차가 기록된 번호는 해당 회차와, 이전에 저장된 번호는 최신 회차와 비교
  const findDraw = async (targetRound) => {
    if (!targetRound || targetRound === latestDraw?.round) return latestDraw
    const draw = await fetchLottoRound(targetRound)
    if (draw.round !== targetRound) throw new Error('회차 불일치')
    return draw
  }

  const handleCompare = async (entry) => {
    try {
      const draw = await findDraw(entry.targetRound)
      if (draw) compareNumbers(entry.id, draw)
    } catch {
      showNotice(`${entry.targetRound}회 결과가 아직 없거나 불러오지 못했습니다`)
    }
  }

  const handleCompareAll = async () => {
    const draws = new Map()
    let skipped = 0
    for (const entry of savedNumbers) {
      const key = entry.targetRound || 'latest'
      if (!draws.has(key)) draws.set(key, await findDraw(entry.targetRound).catch(() => null))
      const draw = draws.get(key)
      if (draw) compareNumbers(entry.id, draw)
      else skipped++
    }
    if (skipped > 0) showNotice(`${skipped}세트는 결과가 없어 비교하지 못했습니다`)
  }

  const handleManualSave = (numbers, round) => {
    saveNumbers(numbers, 'manual', round)
    setIsAdding(false)
    showNotice(`${round}회 번호를 저장했습니다`)
  }

  const manualEntry = isAdding ? (
    <ManualEntryForm onSave={handleManualSave} onCancel={() => setIsAdding(false)} />
  ) : (
    <button className="add-manual-btn" onClick={() => setIsAdding(true)}>
      ✏️ 번호 직접 추가
    </button>
  )

  if (savedNumbers.length === 0) {
    return (
      <div className="my-numbers-empty">
        <div className="empty-icon">📂</div>
        <h2>저장된 번호가 없습니다</h2>
        <p>번호 생성 페이지에서 💾 버튼을 누르거나 직접 추가하세요</p>
        {manualEntry}
      </div>
    )
  }

  return (
    <div className="my-numbers-page">
      <div className="my-numbers-header">
        <div>
          <h1>내 번호 보관함</h1>
          <p className="my-numbers-sub">저장된 번호 {savedNumbers.length}세트</p>
        </div>
        <button className="compare-all-btn" onClick={handleCompareAll}>
          🔍 전체 비교
        </button>
      </div>

      {manualEntry}

      {latestDraw && (
        <div className="latest-draw-info">
          <span className="ldi-label">최신 당첨번호 ({latestDraw.round}회 · {latestDraw.date})</span>
          <div className="ldi-balls">
            {latestDraw.numbers.map((n) => <LottoBall key={n} number={n} size="sm" />)}
            <span className="bonus-sep">+</span>
            <LottoBall number={latestDraw.bonus} size="sm" />
          </div>
        </div>
      )}

      <div className="saved-grid">
        {savedNumbers.map((entry) => (
          <SavedCard
            key={entry.id}
            entry={entry}
            recentDraw={latestDraw}
            onDelete={handleDelete}
            onCompare={handleCompare}
          />
        ))}
      </div>

      {notice && !confirmDeleteId && <div className="toast">{notice}</div>}

      {confirmDeleteId && (
        <div className="toast toast--warn">
          한번 더 누르면 삭제됩니다
        </div>
      )}
    </div>
  )
}
