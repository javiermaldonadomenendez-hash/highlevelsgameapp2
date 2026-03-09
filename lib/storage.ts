// ── STORAGE KEYS ─────────────────────────────────────────────
export const KPI_KEY     = 'hl_kpi_v3'
export const QUEST_KEY   = 'hl_quests_v1'
export const CONT_KEY    = 'hl_contacts_v1'
export const XP_KEY      = 'hl_xp_v1'
export const STREAK_KEY  = 'hl_streak_v1'
export const MN_KEY      = 'hl_massnahmen_v1'
export const BWS_KEY     = 'hl_bws_v2'
export const PIN_KEY     = 'hl_pinboard_v1'
export const BWS_RESET_KEY = 'hl_lastBwsResetMonth'
export const CUSTOM_PIN_KEY = 'hl_custom_pins_v1'

// ── TYPES ─────────────────────────────────────────────────────
export interface Streak {
  count: number
  lastDay: string
}

export interface MassnahmenData {
  popa: { person: string; items: string[] }
  poku: { person: string; items: string[] }
}

export interface Contact {
  id: number
  emoji: string
  first: string
  last: string
  phone: string
  bday: string
  bedarf: string
  type: 'popa' | 'poku'
}

export interface PinboardData {
  notes: string
  tasks: { text: string; done: boolean }[]
  thoughts: string
}

// ── LOW-LEVEL HELPERS ─────────────────────────────────────────
export function ls<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback
  try {
    const v = localStorage.getItem(key)
    return v !== null ? JSON.parse(v) : fallback
  } catch {
    return fallback
  }
}

export function lsSet(key: string, value: unknown): void {
  if (typeof window === 'undefined') return
  localStorage.setItem(key, JSON.stringify(value))
}

// ── DATE HELPERS ──────────────────────────────────────────────
export function weekKey(): string {
  const d = new Date()
  const y = d.getFullYear()
  const s = new Date(y, 0, 1)
  const w = Math.ceil(((d.getTime() - s.getTime()) / 86400000 + s.getDay() + 1) / 7)
  return `${y}-W${w}`
}

export function dayKey(): string {
  const d = new Date()
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
}

export function bwsKey(): string {
  const d = new Date()
  return `${d.getFullYear()}-${d.getMonth() + 1}`
}

export function currentMonthKey(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

// ── KPI ───────────────────────────────────────────────────────
export function kpiLoad(): Record<number, Record<string, unknown>> {
  return ls(KPI_KEY, {})
}

export function kpiSave(d: Record<number, Record<string, unknown>>): void {
  lsSet(KPI_KEY, d)
}

export function getMemberWeek(uid: number): Record<string, unknown> {
  const d = kpiLoad()
  const wk = weekKey()
  return (d[uid] && d[uid][wk]) ? (d[uid][wk] as Record<string, unknown>) : {}
}

export function setMemberWeek(uid: number, data: Record<string, unknown>): void {
  const d = kpiLoad()
  const wk = weekKey()
  if (!d[uid]) d[uid] = {}
  d[uid][wk] = data
  kpiSave(d)
}

// ── QUESTS ───────────────────────────────────────────────────
export function questLoad(uid: number): Record<string, boolean> {
  const d = ls<Record<number, Record<string, Record<string, boolean>>>>(QUEST_KEY, {})
  const dk = dayKey()
  return (d[uid] && d[uid][dk]) ? d[uid][dk] : {}
}

export function questSave(uid: number, data: Record<string, boolean>): void {
  const d = ls<Record<number, Record<string, Record<string, boolean>>>>(QUEST_KEY, {})
  if (!d[uid]) d[uid] = {}
  d[uid][dayKey()] = data
  lsSet(QUEST_KEY, d)
}

// ── XP & STREAK ───────────────────────────────────────────────
export function xpLoad(uid: number): number {
  const d = ls<Record<number, number>>(XP_KEY, {})
  return d[uid] || 0
}

export function xpSave(uid: number, v: number): void {
  const d = ls<Record<number, number>>(XP_KEY, {})
  d[uid] = v
  lsSet(XP_KEY, d)
}

export function streakLoad(uid: number): Streak {
  const d = ls<Record<number, Streak>>(STREAK_KEY, {})
  return d[uid] || { count: 0, lastDay: '' }
}

export function streakSave(uid: number, data: Streak): void {
  const d = ls<Record<number, Streak>>(STREAK_KEY, {})
  d[uid] = data
  lsSet(STREAK_KEY, d)
}

// ── MASSNAHMEN ───────────────────────────────────────────────
export function mnLoad(uid: number): MassnahmenData {
  const d = ls<Record<number, Record<string, MassnahmenData>>>(MN_KEY, {})
  const dk = dayKey()
  return (d[uid] && d[uid][dk])
    ? d[uid][dk]
    : { popa: { person: '', items: ['', '', ''] }, poku: { person: '', items: ['', '', ''] } }
}

export function mnSave(uid: number, data: MassnahmenData): void {
  const d = ls<Record<number, Record<string, MassnahmenData>>>(MN_KEY, {})
  if (!d[uid]) d[uid] = {}
  d[uid][dayKey()] = data
  lsSet(MN_KEY, d)
}

// ── BWS ──────────────────────────────────────────────────────
export function bwsLoad(uid: number): number {
  const d = ls<Record<number, Record<string, number>>>(BWS_KEY, {})
  const mk = bwsKey()
  return (d[uid] && d[uid][mk] !== undefined) ? d[uid][mk] : 0
}

export function bwsSave(uid: number, v: number): void {
  const d = ls<Record<number, Record<string, number>>>(BWS_KEY, {})
  if (!d[uid]) d[uid] = {}
  d[uid][bwsKey()] = v
  lsSet(BWS_KEY, d)
}

// ── CONTACTS ─────────────────────────────────────────────────
export function ctLoad(): Contact[] {
  return ls<Contact[]>(CONT_KEY, [])
}

export function ctSave(d: Contact[]): void {
  lsSet(CONT_KEY, d)
}

// ── PINBOARD ─────────────────────────────────────────────────
export function pinLoad(uid: number): PinboardData {
  return ls<PinboardData>(`${PIN_KEY}_${uid}`, { notes: '', tasks: [], thoughts: '' })
}

export function pinSave(uid: number, data: PinboardData): void {
  lsSet(`${PIN_KEY}_${uid}`, data)
}

// ── CUSTOM PIN ───────────────────────────────────────────────
export function customPinLoad(): Record<number, string> {
  return ls<Record<number, string>>(CUSTOM_PIN_KEY, {})
}

export function customPinSave(uid: number, pin: string): void {
  const d = customPinLoad()
  d[uid] = pin
  lsSet(CUSTOM_PIN_KEY, d)
}

// ── KPI HELPERS ───────────────────────────────────────────────
import { KPIS } from './constants'

export function calcPtsWithSliders(entries: Record<string, unknown>): number {
  let pts = 0
  const SLIDER_IDS = ['tel_5h', 'wuc_30']
  KPIS.forEach(k => {
    if (SLIDER_IDS.includes(k.id)) {
      const raw = entries[k.id]
      const val = typeof raw === 'number' ? raw
        : Array.isArray(raw) ? raw.filter((v: unknown) => v && String(v).trim()).length
        : 0
      pts += Math.min(val / k.target, 1) * k.pts
    } else {
      const arr = Array.isArray(entries[k.id]) ? entries[k.id] as string[] : []
      pts += Math.min(arr.filter(v => v && v.trim()).length / k.target, 1) * k.pts
    }
  })
  return Math.round(pts * 10) / 10
}

export function sliderLoad(uid: number, kid: string): number {
  const entries = getMemberWeek(uid)
  const raw = entries[kid]
  if (typeof raw === 'number') return raw
  if (Array.isArray(raw)) return raw.filter((v: unknown) => v && String(v).trim()).length
  return 0
}

// ── UTILS ────────────────────────────────────────────────────
export function initials(name: string): string {
  return name.split(' ').reduce((r, p) => r.length < 2 && p ? r + p[0] : r, '').toUpperCase()
}

export function fmtBWS(n: number): string {
  if (n >= 1000) return (n / 1000).toFixed(n % 1000 === 0 ? 0 : 1) + 'K'
  return n.toLocaleString('de-DE')
}

export function fmtDate(s: string): string {
  if (!s) return ''
  return new Date(s).toLocaleDateString('de-DE', { day: '2-digit', month: 'long', year: 'numeric' })
}
