import React, { useState } from 'react'
import { getUpcomingRound } from '../utils/lottoApi'
import './ManualEntryForm.scss'

export default function ManualEntryForm({ onSave, onCancel }) {
  const upcoming = getUpcomingRound()
  const [round, setRound] = useState(String(upcoming))
  const [picked, setPicked] = useState([])

  const roundNum = Number(round)
  const isValidRound = Number.isInteger(roundNum) && roundNum >= 1 && roundNum <= upcoming
  const canSave = isValidRound && picked.length === 6

  const toggle = (n) =>
    setPicked((prev) =>
      prev.includes(n) ? prev.filter((p) => p !== n) : prev.length < 6 ? [...prev, n] : prev
    )

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!canSave) return
    onSave([...picked].sort((a, b) => a - b), roundNum)
  }

  return (
    <form className="manual-entry" onSubmit={handleSubmit}>
      <label className="manual-entry__round">
        회차
        <input
          type="number"
          inputMode="numeric"
          min="1"
          max={upcoming}
          value={round}
          onChange={(e) => setRound(e.target.value)}
        />
        <span>
          {isValidRound
            ? roundNum === upcoming && '이번 추첨 예정 회차'
            : `1 ~ ${upcoming} 사이로 입력하세요`}
        </span>
      </label>

      <div className="manual-entry__grid">
        {Array.from({ length: 45 }, (_, i) => i + 1).map((n) => (
          <button
            key={n}
            type="button"
            className={`manual-entry__num ${picked.includes(n) ? 'picked' : ''}`}
            aria-pressed={picked.includes(n)}
            disabled={picked.length === 6 && !picked.includes(n)}
            onClick={() => toggle(n)}
          >
            {n}
          </button>
        ))}
      </div>

      <div className="manual-entry__footer">
        <span>{picked.length} / 6개 선택</span>
        <button type="button" className="manual-entry__btn" onClick={onCancel}>취소</button>
        <button type="submit" className="manual-entry__btn primary" disabled={!canSave}>저장</button>
      </div>
    </form>
  )
}
