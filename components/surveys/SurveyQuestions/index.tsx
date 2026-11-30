'use client'

// The questions as a participant sees them: phone-first, large tap targets, native inputs
// (fieldset + legend) so screen readers and keyboards work without extra wiring.
import { useEffect, useRef, useState } from 'react'
import { parseMaxChoices } from '@/lib/data/survey-setup'
import { cn } from '@/lib/utils'
import type { AnswerValue, SurveyQuestionView, SurveyQuestionsProps } from './types'

// Above this many choices, a plain stacked list (e.g. a full country list) is unusable on a
// phone: single_choice switches to a closed dropdown with a search box (Combobox, below);
// multi_choice keeps the filterable tile list, since a closed trigger can't show several picks.
const FILTER_ABOVE = 8

const TILE = cn(
  'flex min-h-12 cursor-pointer items-center rounded-lg border border-border bg-muted/40 text-base transition-colors',
  'peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground',
  'peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50 peer-disabled:cursor-default',
)

function Heading({ q, index, total }: { q: SurveyQuestionView; index: number; total: number }) {
  return (
    <>
      <span className="mb-1 block text-xs font-medium text-muted-foreground">
        Question {index + 1} of {total}{q.isRequired ? '' : ' · optional'}
      </span>
      <span className="block text-base font-medium leading-snug">{q.text}</span>
    </>
  )
}

function Likert({ q, value, onChange, disabled }: { q: SurveyQuestionView; value: AnswerValue | undefined; onChange: (v: number) => void; disabled?: boolean }) {
  return (
    <>
      <div className="grid grid-cols-5 gap-2">
        {[1, 2, 3, 4, 5].map(n => (
          <label key={n} className="relative">
            <input
              type="radio"
              name={q.versionId}
              value={n}
              checked={value === n}
              onChange={() => onChange(n)}
              disabled={disabled}
              className="peer sr-only"
              aria-label={`${n} of 5${n === 1 && q.scaleMinLabel ? `, ${q.scaleMinLabel}` : ''}${n === 5 && q.scaleMaxLabel ? `, ${q.scaleMaxLabel}` : ''}`}
            />
            <span className={cn(TILE, 'justify-center font-semibold')} aria-hidden="true">{n}</span>
          </label>
        ))}
      </div>
      {(q.scaleMinLabel || q.scaleMaxLabel) && (
        <div className="flex justify-between gap-4 text-xs text-muted-foreground" aria-hidden="true">
          <span>{q.scaleMinLabel}</span>
          <span className="text-right">{q.scaleMaxLabel}</span>
        </div>
      )}
    </>
  )
}

// A closed trigger that opens a search box + listbox below it, for single_choice questions with
// too many options to stack as tiles (e.g. 198 countries). Closes on pick, Escape, or outside click.
function Combobox({ q, value, onChange, disabled }: { q: SurveyQuestionView; value: AnswerValue | undefined; onChange: (v: string) => void; disabled?: boolean }) {
  const options = q.options ?? []
  const [open, setOpen] = useState(false)
  const [filter, setFilter] = useState('')
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const visible = filter.trim()
    ? options.filter(o => o.toLowerCase().includes(filter.trim().toLowerCase()))
    : options

  useEffect(() => {
    if (!open) return
    inputRef.current?.focus()
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false)
    }
    const onKeyDown = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen(o => !o)}
        className={cn(
          'flex min-h-12 w-full items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-4 text-left text-[15px] transition-colors',
          'focus-visible:border-ring focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-default',
        )}
      >
        <span className={cn(!value && 'text-muted-foreground')}>{typeof value === 'string' && value ? value : 'Select…'}</span>
        <span aria-hidden="true" className={cn('text-muted-foreground transition-transform', open && 'rotate-180')}>▾</span>
      </button>
      {open && (
        <div className="absolute z-10 mt-1 w-full overflow-hidden rounded-lg border border-border bg-background shadow-lg">
          <input
            ref={inputRef}
            type="text"
            value={filter}
            onChange={e => setFilter(e.target.value)}
            placeholder={`Search ${options.length} choices…`}
            aria-label={`Search ${options.length} choices`}
            className="w-full border-b border-border px-3 py-2.5 text-base outline-none"
          />
          <div role="listbox" className="max-h-64 overflow-y-auto p-1">
            {visible.length === 0 && <p className="px-3 py-2.5 text-sm text-muted-foreground">No matches for &quot;{filter}&quot;.</p>}
            {visible.map(option => (
              <button
                key={option}
                type="button"
                role="option"
                aria-selected={value === option}
                onClick={() => { onChange(option); setFilter(''); setOpen(false) }}
                className={cn(
                  'block w-full rounded-md px-3 py-2.5 text-left text-[15px] hover:bg-muted',
                  value === option && 'bg-primary text-primary-foreground hover:bg-primary',
                )}
              >
                {option}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function Choices({ q, value, onChange, multi, disabled }: { q: SurveyQuestionView; value: AnswerValue | undefined; onChange: (v: AnswerValue | undefined) => void; multi: boolean; disabled?: boolean }) {
  const picked = Array.isArray(value) ? value : []
  const options = q.options ?? []
  const [filter, setFilter] = useState('')
  const visible = filter.trim()
    ? options.filter(o => o.toLowerCase().includes(filter.trim().toLowerCase()))
    : options
  // "(select up to N)" in the question text caps how many boxes can be ticked at once -
  // lib/data/survey-answers.ts enforces the same limit server-side on submit.
  const max = multi ? parseMaxChoices(q.text) : null
  const atMax = Boolean(max && picked.length >= max)
  return (
    <div className="flex flex-col gap-2">
      {max && (
        <p className="text-xs text-muted-foreground">
          {picked.length} of {max} selected
        </p>
      )}
      {options.length > FILTER_ABOVE && (
        <input
          type="text"
          value={filter}
          onChange={e => setFilter(e.target.value)}
          disabled={disabled}
          placeholder="Type to filter…"
          aria-label={`Filter ${options.length} choices`}
          className="mb-1 w-full rounded-lg border border-border bg-background px-3 py-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        />
      )}
      {options.length > FILTER_ABOVE && visible.length === 0 && (
        <p className="text-sm text-muted-foreground">No matches for &quot;{filter}&quot;.</p>
      )}
      {visible.map(option => {
        const isChecked = multi ? picked.includes(option) : value === option
        const boxDisabled = disabled || (multi && atMax && !isChecked)
        return (
          <label key={option} className="relative">
            <input
              type={multi ? 'checkbox' : 'radio'}
              name={q.versionId}
              value={option}
              checked={isChecked}
              onChange={e => {
                if (!multi) return onChange(option)
                const next = e.target.checked ? [...picked, option] : picked.filter(o => o !== option)
                onChange(next.length > 0 ? next : undefined)
              }}
              disabled={boxDisabled}
              className="peer sr-only"
            />
            <span className={cn(TILE, 'px-4 text-[15px]', boxDisabled && !isChecked && 'opacity-50')}>{option}</span>
          </label>
        )
      })}
    </div>
  )
}

export default function SurveyQuestions({ questions, values, onChange, disabled }: SurveyQuestionsProps) {
  return (
    <div className="flex flex-col">
      {questions.map((q, i) => {
        const value = values[q.versionId]
        if (q.type === 'text') {
          return (
            <div key={q.versionId} id={`question-${q.versionId}`} className="flex scroll-mt-4 flex-col gap-3 border-b border-border py-5 last:border-b-0">
              <label htmlFor={`q-${q.versionId}`}><Heading q={q} index={i} total={questions.length} /></label>
              <textarea
                id={`q-${q.versionId}`}
                value={typeof value === 'string' ? value : ''}
                onChange={e => onChange(q.versionId, e.target.value || undefined)}
                disabled={disabled}
                rows={3}
                maxLength={2000}
                placeholder="Your answer"
                className="min-h-24 w-full rounded-lg border border-border bg-background px-3 py-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              />
            </div>
          )
        }
        return (
          <fieldset key={q.versionId} id={`question-${q.versionId}`} className="flex min-w-0 scroll-mt-4 flex-col gap-3 border-b border-border py-5 last:border-b-0">
            <legend className="contents"><Heading q={q} index={i} total={questions.length} /></legend>
            {q.type === 'likert_5'
              ? <Likert q={q} value={value} onChange={v => onChange(q.versionId, v)} disabled={disabled} />
              : q.type === 'single_choice' && (q.options ?? []).length > FILTER_ABOVE
                ? <Combobox q={q} value={value} onChange={v => onChange(q.versionId, v)} disabled={disabled} />
                : <Choices q={q} value={value} onChange={v => onChange(q.versionId, v)} multi={q.type === 'multi_choice'} disabled={disabled} />}
          </fieldset>
        )
      })}
    </div>
  )
}
