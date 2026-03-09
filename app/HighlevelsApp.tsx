'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import {
  MEMBERS, TEAMS, LEADER_IDS, KPIS, MAX_PTS, QUESTS, TOTAL_XP,
  TEAM_CONFIG, CONTACT_EMOJIS, Member
} from '../lib/constants'
import {
  ls, lsSet, weekKey, dayKey, bwsKey, currentMonthKey,
  kpiLoad, kpiSave, getMemberWeek, setMemberWeek,
  questLoad, questSave, xpLoad, xpSave, streakLoad, streakSave,
  mnLoad, mnSave, bwsLoad, bwsSave, ctLoad, ctSave, pinLoad, pinSave,
  customPinLoad, customPinSave, calcPtsWithSliders, sliderLoad,
  initials, fmtBWS, fmtDate,
  KPI_KEY, BWS_RESET_KEY,
  type Contact, type MassnahmenData, type PinboardData
} from '../lib/storage'

// ── CLOUD SYNC ───────────────────────────────────────────────
const API_BASE = '/api/data'
let _syncPending: Record<string, { action: string; payload: Record<string, unknown> }> = {}
let _syncTimer: ReturnType<typeof setTimeout> | null = null

function cloudPost(action: string, payload: Record<string, unknown>) {
  const key = action + (payload.userId || '')
  _syncPending[key] = { action, payload }
  if (_syncTimer) clearTimeout(_syncTimer)
  _syncTimer = setTimeout(() => {
    const pending = _syncPending; _syncPending = {}; _syncTimer = null
    Object.values(pending).forEach(item => {
      fetch(API_BASE, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: item.action, ...item.payload })
      }).catch(() => {})
    })
  }, 400)
}

function cloudFetchUser(uid: number, cb: (d: Record<string, unknown>) => void) {
  fetch(`${API_BASE}?action=getUser&userId=${uid}`)
    .then(r => r.ok ? r.json() : null)
    .then(d => { if (d) cb(d) })
    .catch(() => {})
}

// ── HELPERS ──────────────────────────────────────────────────
function kwNum() { return parseInt(weekKey().split('-W')[1]) }
function escHtml(s: string) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}
function getEffectivePin(member: Member): string {
  const customs = customPinLoad()
  return customs[member.id] || member.pin
}
function nextFriday(): Date {
  const d = new Date(), day = d.getDay(), diff = (5 - day + 7) % 7 || 7
  const fr = new Date(d); fr.setDate(d.getDate() + diff); fr.setHours(15, 0, 0, 0)
  return fr
}
function pendingQuests(uid: number): number {
  const qd = questLoad(uid)
  return QUESTS.filter(q => !qd[q.id]).length
}

export default function HighlevelsApp() {
  const [screen, setScreen] = useState<'login' | 'app'>('login')
  const [user, setUser] = useState<Member | null>(null)
  const [pinBuf, setPinBuf] = useState('')
  const [pinChangeMode, setPinChangeMode] = useState(false)
  const [pinNewBuf, setPinNewBuf] = useState('')
  const [pinNewStep, setPinNewStep] = useState(0)
  const [openTeam, setOpenTeam] = useState<'kurosch' | 'michael' | null>(null)
  const [selectedMember, setSelectedMember] = useState<Member | null>(null)
  const [currentTab, setCurrentTab] = useState<string>('quests')
  const [openKecId, setOpenKecId] = useState<string | null>(null)
  const [dlText, setDlText] = useState('–')
  const [dlUrgent, setDlUrgent] = useState(false)
  const [dlPct, setDlPct] = useState(100)
  const [toast, setToast] = useState<{ msg: string; color?: string; show: boolean }>({ msg: '', show: false })
  const [xpPop, setXpPop] = useState<{ txt: string; show: boolean }>({ txt: '', show: false })
  const [cookieChoice, setCookieChoice] = useState<string | null>(null)
  const [notifAsked, setNotifAsked] = useState(false)
  const [notifShow, setNotifShow] = useState(false)
  const [cookieShow, setCookieShow] = useState(false)

  // Overlay states
  const [mnOverlay, setMnOverlay] = useState(false)
  const [ctFormOverlay, setCtFormOverlay] = useState(false)
  const [ctDetailOverlay, setCtDetailOverlay] = useState(false)
  const [azConsentModal, setAzConsentModal] = useState(false)
  const [azConsentCur, setAzConsentCur] = useState('')
  const [azConsentCk, setAzConsentCk] = useState('')

  // Quest state
  const [questData, setQuestData] = useState<Record<string, boolean>>({})
  const [xpVal, setXpVal] = useState(0)
  const [streak, setStreak] = useState({ count: 0, lastDay: '' })
  const [mnType, setMnType] = useState<'popa' | 'poku'>('popa')
  const [mnPersonVal, setMnPersonVal] = useState('')
  const [mnItems, setMnItems] = useState(['', '', ''])

  // KPI state
  const [kpiEntries, setKpiEntries] = useState<Record<string, unknown>>({})
  const [bwsVal, setBwsVal] = useState(0)
  const [bwsInput, setBwsInput] = useState('')

  // Contacts state
  const [contacts, setContacts] = useState<Contact[]>([])
  const [ctFilter, setCtFilter] = useState('all')
  const [ctSearch, setCtSearch] = useState('')
  const [ctFormMode, setCtFormMode] = useState<'new' | 'edit'>('new')
  const [ctEditId, setCtEditId] = useState<number | null>(null)
  const [ctType, setCtType] = useState<'popa' | 'poku'>('popa')
  const [ctEmoji, setCtEmoji] = useState('')
  const [ctFirst, setCtFirst] = useState('')
  const [ctLast, setCtLast] = useState('')
  const [ctPhone, setCtPhone] = useState('')
  const [ctBday, setCtBday] = useState('')
  const [ctBedarf, setCtBedarf] = useState('')
  const [viewCt, setViewCt] = useState<Contact | null>(null)

  // Pinboard state
  const [pinData, setPinData] = useState<PinboardData>({ notes: '', tasks: [], thoughts: '' })

  const deadlineTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // ── INIT ────────────────────────────────────────────────────
  useEffect(() => {
    const choice = ls('hl_cookie', null)
    setCookieChoice(choice)
    if (!choice) setTimeout(() => setCookieShow(true), 800)
    setNotifAsked(ls('hl_notif_asked', false))
  }, [])

  // ── DEADLINE TIMER ───────────────────────────────────────────
  const updateDeadline = useCallback(() => {
    const now = new Date(), dl = nextFriday(), diff = dl.getTime() - now.getTime()
    if (diff < 0) { setDlText('Vorbei!'); setDlUrgent(true); return }
    const d = Math.floor(diff / 86400000), h = Math.floor((diff % 86400000) / 3600000), m = Math.floor((diff % 3600000) / 60000)
    setDlText(`FR 15:00 · ${d ? d + 'T ' : ''}${h}H ${m}M`)
    setDlUrgent(diff < 7200000)
    setDlPct(Math.max(0, Math.min(100, (1 - diff / (7 * 86400000)) * 100)))
  }, [])

  useEffect(() => {
    if (screen === 'app') {
      updateDeadline()
      deadlineTimerRef.current = setInterval(updateDeadline, 1000)
    } else {
      if (deadlineTimerRef.current) clearInterval(deadlineTimerRef.current)
    }
    return () => { if (deadlineTimerRef.current) clearInterval(deadlineTimerRef.current) }
  }, [screen, updateDeadline])

  // ── TOAST ────────────────────────────────────────────────────
  function showToast(msg: string, color?: string) {
    setToast({ msg, color, show: true })
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    toastTimerRef.current = setTimeout(() => setToast(t => ({ ...t, show: false })), 3000)
  }

  function showXPPop(txt: string) {
    setXpPop({ txt, show: false })
    setTimeout(() => setXpPop({ txt, show: true }), 20)
    setTimeout(() => setXpPop({ txt, show: false }), 1500)
  }

  function confettiBurst() {
    const cols = ['#22c97a', '#f5a623', '#4f8cff', '#ff4f4f', '#fff']
    for (let i = 0; i < 26; i++) {
      const el = document.createElement('div')
      el.className = 'confetti-piece'
      el.style.cssText = `left:${Math.random() * 100}vw;top:-10px;background:${cols[i % cols.length]};animation-delay:${Math.random() * 0.5}s;border-radius:${Math.random() > 0.5 ? '50%' : '2px'}`
      document.body.appendChild(el)
      setTimeout(() => el.remove(), 2000)
    }
  }

  // ── LOGIN ────────────────────────────────────────────────────
  function selectMember(m: Member) {
    setSelectedMember(m)
    setPinBuf('')
    setPinChangeMode(false)
    setPinNewBuf('')
    setPinNewStep(0)
  }

  function handlePk(n: number) {
    if (pinChangeMode) {
      if (n === -1) {
        if (pinNewStep === 0 && pinNewBuf.length === 4) {
          setPinNewStep(1); setPinBuf(''); showToast('PIN wiederholen')
        } else if (pinNewStep === 1 && pinBuf.length === 4) {
          if (pinBuf === pinNewBuf) {
            customPinSave(selectedMember!.id, pinBuf)
            setPinChangeMode(false); setPinNewBuf(''); setPinNewStep(0); setPinBuf('')
            showToast('✅ PIN gesetzt!', 'green')
          } else {
            setPinBuf(''); setPinNewBuf(''); setPinNewStep(0)
            showToast('❌ PINs stimmen nicht überein')
          }
        }
        return
      }
      if (pinNewStep === 0) {
        if (pinNewBuf.length >= 4) return
        const nb = pinNewBuf + String(n)
        setPinNewBuf(nb); setPinBuf(nb)
        if (nb.length === 4) setTimeout(() => handlePk(-1), 120)
      } else {
        if (pinBuf.length >= 4) return
        const nb = pinBuf + String(n); setPinBuf(nb)
        if (nb.length === 4) setTimeout(() => handlePk(-1), 120)
      }
      return
    }
    if (n === -1) { tryLogin(); return }
    if (pinBuf.length >= 4) return
    const nb = pinBuf + String(n); setPinBuf(nb)
    if (nb.length === 4) setTimeout(tryLogin, 60)
  }

  function tryLogin() {
    if (!selectedMember) return
    const correct = getEffectivePin(selectedMember)
    if (pinBuf === correct || pinBuf.length === 4 && pinBuf === correct) {
      doLogin()
    } else {
      setPinBuf(''); showToast('❌ Falscher PIN')
    }
  }

  // Need to capture pinBuf in a ref for the timeout callback
  const pinBufRef = useRef(pinBuf)
  useEffect(() => { pinBufRef.current = pinBuf }, [pinBuf])

  function tryLoginFromBuf(buf: string) {
    if (!selectedMember) return
    const correct = getEffectivePin(selectedMember)
    if (buf === correct) {
      doLoginMember(selectedMember)
    } else {
      setPinBuf(''); showToast('❌ Falscher PIN')
    }
  }

  function doLoginMember(m: Member) {
    setUser(m)
    setScreen('app')
    setCurrentTab('quests')
    loadUserData(m)
    checkBwsMonthReset()
    cloudSyncOnLogin(m.id)
    scheduleNotifs(m.id)
    if ('Notification' in window) {
      if (Notification.permission === 'granted') {
        scheduleMotiNotifs()
      } else if (Notification.permission === 'default') {
        setTimeout(() => {
          Notification.requestPermission().then(perm => {
            if (perm === 'granted') { scheduleMotiNotifs(); showToast('🔔 Push aktiviert!', 'green') }
          })
        }, 2000)
      }
    }
    if (!ls('hl_notif_asked', false)) setTimeout(() => setNotifShow(true), 3000)
  }

  function doLogin() {
    if (selectedMember) doLoginMember(selectedMember)
  }

  function logout() {
    if (!confirm('Abmelden?')) return
    setUser(null); setSelectedMember(null); setScreen('login')
    setPinBuf(''); setOpenTeam(null)
  }

  function loadUserData(m: Member) {
    setQuestData(questLoad(m.id))
    setXpVal(xpLoad(m.id))
    setStreak(streakLoad(m.id))
    setKpiEntries(getMemberWeek(m.id))
    setBwsVal(bwsLoad(m.id))
    setBwsInput(String(bwsLoad(m.id) || ''))
    setContacts(ctLoad())
    setPinData(pinLoad(m.id))
  }

  // ── STREAK UPDATE ────────────────────────────────────────────
  function updateStreak(uid: number) {
    const qd = questLoad(uid)
    const allDone = QUESTS.every(q => !!qd[q.id])
    if (!allDone) return
    const st = streakLoad(uid), today = dayKey()
    if (st.lastDay === today) return
    const yest = new Date(); yest.setDate(yest.getDate() - 1)
    const yk = `${yest.getFullYear()}-${yest.getMonth() + 1}-${yest.getDate()}`
    const newSt = { count: st.lastDay === yk ? st.count + 1 : 1, lastDay: today }
    streakSave(uid, newSt); setStreak(newSt)
  }

  // ── BWS MONTH RESET ──────────────────────────────────────────
  function checkBwsMonthReset() {
    const cur = currentMonthKey(), last = ls(BWS_RESET_KEY, '')
    if (cur === last) return
    if (last !== '') {
      const ck = `hl_az_consent_${cur}`
      if (!ls(ck, false)) {
        setAzConsentCur(cur); setAzConsentCk(ck); setAzConsentModal(true); return
      }
    }
    doMonthReset(cur)
  }
  function doMonthReset(cur: string) {
    const bd = ls<Record<number, Record<string, number>>>(KPI_KEY, {})
    MEMBERS.forEach(m => { if (bd[m.id]) bd[m.id] = {} })
    lsSet(KPI_KEY, bd); lsSet(BWS_RESET_KEY, cur)
  }

  // ── CLOUD SYNC ON LOGIN ──────────────────────────────────────
  function cloudSyncOnLogin(uid: number) {
    cloudFetchUser(uid, d => {
      const kpiD = d.kpi as Record<string, unknown> | undefined
      if (kpiD) {
        const local = kpiLoad()
        if (!local[uid]) local[uid] = {}
        Object.keys(kpiD).forEach(wk => {
          try { local[uid][wk] = typeof kpiD[wk] === 'string' ? JSON.parse(kpiD[wk] as string) : kpiD[wk] } catch {}
        })
        kpiSave(local)
      }
      const qD = d.quests as Record<string, unknown> | undefined
      if (qD) {
        const qlocal = ls<Record<number, Record<string, Record<string, boolean>>>>('hl_quests_v1', {})
        if (!qlocal[uid]) qlocal[uid] = {}
        Object.keys(qD).forEach(dk => {
          try { qlocal[uid][dk] = typeof qD[dk] === 'string' ? JSON.parse(qD[dk] as string) : qD[dk] as Record<string, boolean> } catch {}
        })
        lsSet('hl_quests_v1', qlocal)
      }
      if (d.xp !== undefined) { const xd = ls<Record<number, number>>('hl_xp_v1', {}); xd[uid] = parseInt(String(d.xp)) || 0; lsSet('hl_xp_v1', xd); setXpVal(xd[uid]) }
      if (d.streak) { const sd = ls<Record<number, { count: number; lastDay: string }>>('hl_streak_v1', {}); try { sd[uid] = typeof d.streak === 'string' ? JSON.parse(d.streak as string) : d.streak as { count: number; lastDay: string } } catch {}; lsSet('hl_streak_v1', sd); setStreak(sd[uid]) }
      setKpiEntries(getMemberWeek(uid))
      setQuestData(questLoad(uid))
    })
  }

  // ── NOTIFICATIONS ────────────────────────────────────────────
  let motiIdx = 0
  const MOTI_MSGS = [
    'Zeit für einen neuen Kontakt 👀 Wer steht heute noch auf deiner Liste?',
    'Mission Check 🔥 Hast du heute schon eine PoPa oder PoKu erledigt?',
    'Highlevels Reminder 🚀 Gewinner telefonieren mehr als andere.',
  ]

  function scheduleMotiNotifs() {
    if (!('Notification' in window) || Notification.permission !== 'granted') return
    const now = new Date()
    ;[10, 12, 14, 16, 18, 20].forEach(hr => {
      const t = new Date(); t.setHours(hr, 0, 0, 0)
      const diff = t.getTime() - now.getTime()
      if (diff > 0) {
        setTimeout(() => {
          if (Notification.permission !== 'granted') return
          const msg = MOTI_MSGS[motiIdx++ % MOTI_MSGS.length]
          new Notification('Highlevels 🚀', { body: msg, tag: `hl-moti-${hr}` })
        }, diff)
      }
    })
  }

  function scheduleNotifs(uid: number) {
    if (!ls('hl_notif', false) || !('Notification' in window) || Notification.permission !== 'granted') return
    const now = new Date()
    ;[18, 21].forEach(h => {
      const t = new Date(); t.setHours(h, 0, 0, 0)
      const diff = t.getTime() - now.getTime()
      if (diff > 0) {
        setTimeout(() => {
          const pq = pendingQuests(uid)
          if (pq > 0) new Notification('Highlevels Reminder', { body: `Du hast heute noch ${pq} offene Quests.` })
        }, diff)
      }
    })
  }

  // ── QUEST ACTIONS ────────────────────────────────────────────
  function toggleQuest(qid: string) {
    if (!user) return
    if (qid === 'massnahmen_popa' || qid === 'massnahmen_poku') {
      openMassnahmenModal(qid === 'massnahmen_popa' ? 'popa' : 'poku'); return
    }
    const qd = { ...questLoad(user.id) }
    const wasDone = !!qd[qid]
    qd[qid] = !wasDone
    questSave(user.id, qd)
    const q = QUESTS.find(x => x.id === qid)!
    let xp = xpLoad(user.id)
    if (!wasDone) {
      xp += q.xp; xpSave(user.id, xp); showXPPop(`+${q.xp} XP`); updateStreak(user.id)
      showToast(`✅ ${q.name} erledigt! +${q.xp} XP`, 'green')
      cloudPost('saveXP', { userId: user.id, data: { xp, streak: streakLoad(user.id) } })
    } else {
      xp = Math.max(0, xp - q.xp); xpSave(user.id, xp); showToast(`↩ ${q.name} zurückgesetzt`)
    }
    setXpVal(xp)
    setQuestData({ ...qd })
    const newQd = questLoad(user.id)
    if (QUESTS.every(q => !!newQd[q.id])) {
      showToast('🏆 Alle Quests erledigt!'); confettiBurst()
    }
    cloudPost('saveQuests', { userId: user.id, dayKey: dayKey(), data: qd })
  }

  // ── MASSNAHMEN ───────────────────────────────────────────────
  function openMassnahmenModal(type: 'popa' | 'poku') {
    const mnDat = mnLoad(user!.id)
    const ent = mnDat[type] || { person: '', items: ['', '', ''] }
    setMnType(type); setMnPersonVal(ent.person || ''); setMnItems([...ent.items])
    setMnOverlay(true)
  }

  function saveMassnahmen() {
    if (!user) return
    const mnDat = mnLoad(user.id)
    const ent = { person: mnPersonVal.trim(), items: mnItems.map(i => i.trim()) }
    mnDat[mnType] = ent; mnSave(user.id, mnDat)
    const filled = ent.items.filter(x => x.length > 0).length
    const qid = `massnahmen_${mnType}`
    const qd = { ...questLoad(user.id) }
    if (filled >= 3 || (ent.person && filled >= 1)) {
      if (!qd[qid]) {
        qd[qid] = true; questSave(user.id, qd)
        const q = QUESTS.find(x => x.id === qid)!
        let xp = xpLoad(user.id); xp += q.xp; xpSave(user.id, xp)
        showXPPop(`+${q.xp} XP`); updateStreak(user.id); setXpVal(xp)
        cloudPost('saveXP', { userId: user.id, data: { xp, streak: streakLoad(user.id) } })
      }
    } else {
      if (qd[qid]) {
        qd[qid] = false; questSave(user.id, qd)
        const q2 = QUESTS.find(x => x.id === qid)
        if (q2) { let xp2 = xpLoad(user.id); xp2 = Math.max(0, xp2 - q2.xp); xpSave(user.id, xp2); setXpVal(xp2) }
      }
    }
    setQuestData({ ...qd })
    setMnOverlay(false); showToast('✅ Maßnahmen gespeichert', 'green')
    cloudPost('saveMassnahmen', { userId: user.id, dayKey: dayKey(), data: mnDat })
  }

  // ── KPI ACTIONS ───────────────────────────────────────────────
  function handleKecInput(kid: string, idx: number, val: string) {
    const entries = { ...getMemberWeek(user!.id) }
    const arr = Array.isArray(entries[kid]) ? [...(entries[kid] as string[])] : Array(KPIS.find(k => k.id === kid)!.target).fill('')
    while (arr.length <= idx) arr.push('')
    arr[idx] = val; entries[kid] = arr
    setMemberWeek(user!.id, entries); setKpiEntries({ ...entries })
  }

  function handleSlider(kid: string, newVal: number) {
    const k = KPIS.find(x => x.id === kid)!
    const clamped = Math.max(0, Math.min(k.target, newVal))
    const entries = { ...getMemberWeek(user!.id) }
    entries[kid] = clamped; setMemberWeek(user!.id, entries); setKpiEntries({ ...entries })
  }

  function saveKec(kid: string) {
    showToast('✅ Gespeichert', 'green')
    cloudPost('saveKPI', { userId: user!.id, weekKey: weekKey(), data: getMemberWeek(user!.id) })
  }

  function clearKec(kid: string) {
    const entries = { ...getMemberWeek(user!.id) }
    entries[kid] = []; setMemberWeek(user!.id, entries); setKpiEntries({ ...entries })
    showToast('Geleert')
  }

  function saveAllKpis() {
    showToast('✅ Alle KPIs gespeichert', 'green')
    cloudPost('saveKPI', { userId: user!.id, weekKey: weekKey(), data: getMemberWeek(user!.id) })
  }

  function saveBws() {
    const v = Math.max(0, parseInt(bwsInput) || 0)
    bwsSave(user!.id, v); setBwsVal(v); showToast(`✅ BWS gespeichert: ${fmtBWS(v)}`, 'green')
    cloudPost('saveBWS', { userId: user!.id, monthKey: bwsKey(), data: v })
  }

  // ── CONTACTS ─────────────────────────────────────────────────
  function openContactModal(editId?: number) {
    setCtFormMode(editId ? 'edit' : 'new')
    setCtEditId(editId || null)
    const ct = editId ? ctLoad().find(x => x.id === editId) : null
    setCtFirst(ct?.first || ''); setCtLast(ct?.last || '')
    setCtPhone(ct?.phone || ''); setCtBday(ct?.bday || '')
    setCtBedarf(ct?.bedarf || ''); setCtEmoji(ct?.emoji || '')
    setCtType(ct?.type || 'popa'); setCtFormOverlay(true)
  }

  function saveContact() {
    if (!ctFirst.trim() && !ctLast.trim()) { showToast('Name eingeben'); return }
    const all = ctLoad()
    const data: Partial<Contact> = {
      first: ctFirst.trim(), last: ctLast.trim(), phone: ctPhone.trim(),
      bday: ctBday, bedarf: ctBedarf.trim(), type: ctType, emoji: ctEmoji
    }
    if (ctEditId) {
      const idx = all.findIndex(x => x.id === ctEditId)
      if (idx !== -1) Object.assign(all[idx], data)
    } else {
      (data as Contact).id = Date.now(); all.push(data as Contact)
    }
    ctSave(all); setContacts([...all]); setCtFormOverlay(false)
    showToast('✅ Kontakt gespeichert', 'green')
  }

  function delCt(id: number) {
    if (!confirm('Kontakt löschen?')) return
    const all = ctLoad().filter(x => x.id !== id)
    ctSave(all); setContacts([...all]); setCtDetailOverlay(false)
    showToast('Kontakt gelöscht')
  }

  function exportVCard() {
    if (!viewCt) return
    const vcard = `BEGIN:VCARD\nVERSION:3.0\nFN:${viewCt.first} ${viewCt.last}\nTEL:${viewCt.phone}\nNOTE:${viewCt.bedarf}\nEND:VCARD`
    const blob = new Blob([vcard], { type: 'text/vcard' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob)
    a.download = `${viewCt.first}_${viewCt.last}.vcf`; a.click()
  }

  // ── PINBOARD ─────────────────────────────────────────────────
  function savePinBoard(silent?: boolean) {
    if (!user) return
    pinSave(user.id, pinData)
    if (!silent) showToast('📌 Board gespeichert', 'green')
  }

  // ── COOKIE ───────────────────────────────────────────────────
  function ckAccept(type: string) {
    lsSet('hl_cookie', type); setCookieChoice(type); setCookieShow(false)
    if (type !== 'settings') showToast(type === 'all' ? '🍪 Alle Cookies akzeptiert' : '🔒 Nur notwendige Cookies')
  }

  // ── BWS HTML BUILDER ─────────────────────────────────────────
  function buildBwsSection() {
    const teamKey = user?.teamKey || 'kurosch'
    const cfg = TEAM_CONFIG[teamKey]
    const maxVal = cfg.bwsMax
    const bpct = Math.min((bwsVal / maxVal) * 100, 100)
    const hc = cfg.bwsChallenges.filter(c => bwsVal >= c.threshold).length
    const tcCls = hc >= 4 ? ' t4' : hc >= 3 ? ' t3' : hc >= 2 ? ' t2' : hc >= 1 ? ' t1' : ''
    const lastHit = cfg.bwsChallenges.filter(c => bwsVal >= c.threshold).pop()
    const bStat = lastHit ? `${lastHit.icon} ${lastHit.label} erreicht!` : ''

    return (
      <div className="bws-module">
        <div className="bws-title">📈 Monats-BWS-Ziel</div>
        <div className="bws-bar-outer">
          <div className={`bws-bar-fill${tcCls}`} style={{ width: bpct.toFixed(1) + '%' }} />
          {cfg.bwsMarks.map(m => (
            <div key={m.label} className="bws-mark" style={{ left: m.pct + '%' }}>
              <span className="bws-mark-lbl">{m.label}</span>
            </div>
          ))}
          <span className="bws-end-lbl">{(maxVal / 1000).toFixed(0)}K</span>
        </div>
        <div className={`bws-status${bStat ? ' hit' : ''}`}>{bStat || (bwsVal > 0 ? fmtBWS(bwsVal) + ' BWS' : '–')}</div>
        <div className="bws-prizes" style={{ gridTemplateColumns: `repeat(${cfg.bwsChallenges.length},1fr)` }}>
          {cfg.bwsChallenges.map(c => {
            const hit = bwsVal >= c.threshold
            return (
              <div key={c.label} className={`bws-prize${hit ? ' hit' : ''}`}>
                <div className="bws-prize-ck">{hit ? '✓' : '○'}</div>
                <div className="bws-prize-name">{c.label}</div>
                <div className="bws-prize-sub">{(c.threshold / 1000).toFixed(0)}K</div>
              </div>
            )
          })}
        </div>
        {cfg.bwsChallenges.filter(c => bwsVal >= c.threshold).map(c => (
          <div key={c.label} className={c.badge}>{c.icon} {c.label}</div>
        ))}
        <div className="bws-input-row">
          <input className="bws-input" type="number" min="0" placeholder="Aktuelle BWS..."
            value={bwsInput} onChange={e => setBwsInput(e.target.value)} />
          <button className="bws-save" onClick={saveBws}>💾 Speichern</button>
        </div>
      </div>
    )
  }

  // ── TAB RENDERS ──────────────────────────────────────────────
  function renderQuests() {
    if (!user) return null
    const qd = questData
    const doneCnt = QUESTS.filter(q => !!qd[q.id]).length
    const pct = Math.round((doneCnt / QUESTS.length) * 100)
    const lvl = Math.floor(xpVal / 500) + 1
    const xpPct = Math.min((xpVal % 500) / 5, 100)
    const today = new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })
    const mnDat = mnLoad(user.id)

    return (
      <div>
        {doneCnt === QUESTS.length && (
          <div style={{ textAlign: 'center', padding: '24px 16px', background: 'var(--card)', border: '1px solid rgba(34,201,122,.3)', borderRadius: 16, marginBottom: 9 }}>
            <div style={{ fontSize: '2.5rem' }}>🏆</div>
            <div style={{ fontFamily: 'Bebas Neue', fontSize: '1.4rem', letterSpacing: '.08em', color: 'var(--green)', marginTop: 6 }}>Alle Quests erledigt!</div>
            <div style={{ fontSize: '.68rem', color: 'var(--muted)', marginTop: 3 }}>Perfekter Tag</div>
          </div>
        )}
        <div className="quest-header">
          <div className="qh-top">
            <div>
              <div className="qh-title">{doneCnt} / {QUESTS.length} Erledigt</div>
              <div className="qh-date">{today}</div>
            </div>
          </div>
          <div className="qh-prog-row">
            <div className="qh-bar-wrap"><div className="qh-bar-fill" style={{ width: pct + '%' }} /></div>
            <div className="qh-pct">{pct}%</div>
          </div>
          <div className="streak-row">🔥 <span className="streak-val">{streak.count}</span> Tage in Folge</div>
        </div>
        <div className="xp-row">
          <div className="xp-label">⚡ Level {lvl} · {xpVal} XP</div>
          <div className="xp-bar-wrap"><div className="xp-bar-fill" style={{ width: xpPct + '%' }} /></div>
          <div className="xp-val">{Math.round(xpVal % 500)} / 500</div>
        </div>
        <div className="sec-label">Tagesaufgaben</div>
        {QUESTS.map(q => {
          const done = !!qd[q.id]
          const isMn = q.id === 'massnahmen_popa' || q.id === 'massnahmen_poku'
          const mnTyp = isMn ? (q.id === 'massnahmen_popa' ? 'popa' : 'poku') : ''
          const mnEnt = isMn ? (mnDat[mnTyp as 'popa' | 'poku'] || { person: '', items: ['', '', ''] }) : null
          return (
            <div key={q.id} className={`qcard${done ? ' done' : ''}`}
              onClick={() => {
                if (isMn) openMassnahmenModal(mnTyp as 'popa' | 'poku')
                else toggleQuest(q.id)
              }}>
              <div className="qcard-check">{done ? '✔️' : ''}</div>
              <div className="qcard-body">
                <div className="qcard-title">{q.icon} {q.name}</div>
                <div className="qcard-desc">{q.desc}</div>
                {isMn && done && mnEnt && (
                  <div className="qcard-mn">
                    {mnEnt.person && <div className={`qm-item${mnTyp === 'poku' ? ' qm-poku' : ''}`}>👤 {mnEnt.person}</div>}
                    {mnEnt.items.map((item, i) => item && (
                      <div key={i} className={`qm-item${mnTyp === 'poku' ? ' qm-poku' : ''}`}>{i + 1}. {item}</div>
                    ))}
                    <button className="qcard-edit-btn" onClick={e => { e.stopPropagation(); openMassnahmenModal(mnTyp as 'popa' | 'poku') }}>✏️ Bearbeiten</button>
                  </div>
                )}
                {isMn && !done && <div className="qcard-hint">→ Tippe um Maßnahmen einzugeben</div>}
              </div>
              <div className="qcard-xp">{q.xp} XP</div>
            </div>
          )
        })}
      </div>
    )
  }

  function renderKPI() {
    if (!user) return null
    const entries = kpiEntries
    const pts = calcPtsWithSliders(entries)
    const pct = Math.round((pts / MAX_PTS) * 100)
    const cats = [
      { key: 'high', label: '⭐ Hauptziele' },
      { key: 'mid', label: '🎯 Aktivitäten' },
      { key: 'ursachen', label: '📞 Ursachen' },
    ]
    const SLIDER_IDS = ['tel_5h', 'wuc_30']

    return (
      <div>
        {buildBwsSection()}
        <div className="kpi-week-hdr">
          <div>
            <div className="wl">KW {kwNum()} · Deine Woche</div>
            <div className="wn">{user.name} · {user.role}</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div className="wpts">{pts}</div>
            <div className="wpts-sub">/ {MAX_PTS} Pts · {pct}%</div>
          </div>
        </div>
        {cats.map(cat => {
          const catKpis = KPIS.filter(k => k.cat === cat.key)
          if (!catKpis.length) return null
          return (
            <div key={cat.key}>
              <div className="kpi-cat-label">{cat.label}</div>
              {catKpis.map(k => {
                if (SLIDER_IDS.includes(k.id)) {
                  const sv = typeof entries[k.id] === 'number' ? entries[k.id] as number : 0
                  const frac = Math.min(sv / k.target, 1)
                  const earned = Math.round(frac * k.pts * 10) / 10
                  const full = sv >= k.target
                  return (
                    <div key={k.id} className="kpi-card" style={{ padding: '12px 13px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 9 }}>
                        <div>
                          <div className="kec-name">{k.name}</div>
                          <div className="kec-prog">{sv} / {k.target}</div>
                        </div>
                        <div className={`kec-pts${full ? ' full' : ''}`}>{earned} Pts</div>
                      </div>
                      <div className="sl-bar-wrap">
                        <div className={`sl-bar-fill${full ? ' sl-full' : ''}`} style={{ width: (frac * 100).toFixed(1) + '%' }} />
                      </div>
                      <div className="sl-row" style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 9 }}>
                        <button className="sl-btn" onClick={() => handleSlider(k.id, sv - 1)}>−</button>
                        <input type="range" className="sl-range" min={0} max={k.target} value={sv}
                          onChange={e => handleSlider(k.id, parseInt(e.target.value))} style={{ flex: 1 }} />
                        <span className="sl-val">{sv}</span>
                        <button className="sl-btn" onClick={() => handleSlider(k.id, sv + 1)}>+</button>
                      </div>
                    </div>
                  )
                }
                const arr = Array.isArray(entries[k.id]) ? entries[k.id] as string[] : []
                const filled = arr.filter(v => v && String(v).trim()).length
                const frac = Math.min(filled / k.target, 1)
                const earned = Math.round(frac * k.pts * 10) / 10
                const isOpen = openKecId === k.id
                return (
                  <div key={k.id} className="kpi-card">
                    <div className="kec-hdr" onClick={() => setOpenKecId(isOpen ? null : k.id)}>
                      <div>
                        <div className="kec-name">{k.name}</div>
                        <div className="kec-prog">{filled} / {k.target}</div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <div className={`kec-pts${filled >= k.target ? ' full' : ''}`}>{earned} Pts</div>
                        <div className={`kec-chev${isOpen ? ' open' : ''}`}>▼</div>
                      </div>
                    </div>
                    <div className="kec-pbar">
                      <div className="kec-pbar-fill" style={{ width: (frac * 100) + '%' }} />
                    </div>
                    {isOpen && (
                      <div className="kec-body open">
                        {Array.from({ length: k.target }).map((_, n) => {
                          const val = arr[n] || ''
                          return (
                            <div key={n} className="kec-entry-row">
                              <div className="kec-num">{n + 1}</div>
                              <input className={`kec-input${String(val).trim() ? ' filled' : ''}`}
                                type="text" value={val} placeholder={k.placeholder}
                                onChange={e => handleKecInput(k.id, n, e.target.value)} />
                              {String(val).trim() && (
                                <button className="kec-del" onClick={() => handleKecInput(k.id, n, '')}>🗑</button>
                              )}
                            </div>
                          )
                        })}
                        <div className="kec-actions">
                          <button className="kec-save" onClick={() => saveKec(k.id)}>💾 Speichern</button>
                          <button className="kec-clear" onClick={() => clearKec(k.id)}>✕ Leeren</button>
                        </div>
                        <div className="kec-pts-lbl">{earned} / {k.pts} Pts</div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )
        })}
        <button className="save-all-btn" onClick={saveAllKpis}>💾 Alles speichern</button>
      </div>
    )
  }

  function renderStats() {
    if (!user) return null
    const entries = kpiEntries
    const pts = calcPtsWithSliders(entries)
    const pct = Math.round((pts / MAX_PTS) * 100)
    const lvl = Math.floor(xpVal / 500) + 1
    const doneCnt = QUESTS.filter(q => !!questData[q.id]).length

    return (
      <div>
        <div className="sec-label">Diese Woche</div>
        <div className="stat-grid">
          <div className="stat-card gold"><div className="stat-val">{pts}</div><div className="stat-lbl">KPI Punkte</div></div>
          <div className="stat-card"><div className="stat-val">{pct}%</div><div className="stat-lbl">von {MAX_PTS} Pts</div></div>
          <div className="stat-card accent"><div className="stat-val">{xpVal}</div><div className="stat-lbl">XP Gesamt</div></div>
          <div className="stat-card"><div className="stat-val">{lvl}</div><div className="stat-lbl">Level</div></div>
          <div className="stat-card green"><div className="stat-val">{streak.count}</div><div className="stat-lbl">Tage Streak</div></div>
          <div className="stat-card"><div className="stat-val">{doneCnt}/{QUESTS.length}</div><div className="stat-lbl">Quests heute</div></div>
        </div>
        <div className="sec-label">KPI Details</div>
        {KPIS.map(k => {
          const arr = Array.isArray(entries[k.id]) ? entries[k.id] as string[] : []
          const filled = arr.filter(v => v && v.trim()).length
          if (!filled) return null
          const frac = Math.min(filled / k.target, 1)
          return (
            <div key={k.id} style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 11, padding: '10px 13px', marginBottom: 5, display: 'flex', alignItems: 'center', gap: 11 }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: '.78rem', fontWeight: 600 }}>{k.name}</div>
                <div style={{ fontSize: '.58rem', color: 'var(--muted)', marginTop: 1 }}>{filled} / {k.target}</div>
              </div>
              <div style={{ fontFamily: 'Bebas Neue', fontSize: '1.05rem', color: frac >= 1 ? 'var(--green)' : 'var(--gold)' }}>
                {Math.round(frac * k.pts * 10) / 10} Pts
              </div>
            </div>
          )
        })}
      </div>
    )
  }

  function renderContacts() {
    const all = contacts
    const filtered = all.filter(ct => {
      const matchType = ctFilter === 'all' || ct.type === ctFilter
      const q = ctSearch.toLowerCase()
      const matchQ = !q || `${ct.first} ${ct.last}`.toLowerCase().includes(q)
      return matchType && matchQ
    }).sort((a, b) => (a.last || '').localeCompare(b.last || ''))

    return (
      <div>
        <div className="ct-top-row">
          <input className="ct-search" placeholder="🔍 Suchen..." value={ctSearch}
            onChange={e => setCtSearch(e.target.value)} />
          <button className="ct-add-fab" onClick={() => openContactModal()}>+</button>
        </div>
        <div className="ct-filters">
          {['all', 'popa', 'poku'].map(f => (
            <button key={f} className={`ct-filter${ctFilter === f ? ' active' : ''}`} onClick={() => setCtFilter(f)}>
              {f === 'all' ? `Alle (${all.length})` : f === 'popa' ? '🍀 PoPa' : '⭐️ PoKu'}
            </button>
          ))}
        </div>
        {!filtered.length ? (
          <div style={{ textAlign: 'center', padding: '36px 20px', color: 'var(--muted)', fontSize: '.78rem' }}>Keine Kontakte gefunden</div>
        ) : filtered.map(ct => (
          <div key={ct.id} className="ct-card" onClick={() => { setViewCt(ct); setCtDetailOverlay(true) }}>
            <div className={`ct-av ${ct.type}`}>{ct.emoji || initials(`${ct.first} ${ct.last}`)}</div>
            <div className="ct-info">
              <div className="ct-name">{ct.first} {ct.last}</div>
              <div className="ct-detail">{ct.phone || 'Kein Telefon'}{ct.bedarf ? ` · ${ct.bedarf}` : ''}</div>
            </div>
            <div className={`ct-type ${ct.type}`}>{ct.type === 'popa' ? 'PoPa' : 'PoKu'}</div>
          </div>
        ))}
      </div>
    )
  }

  function renderPinboard() {
    if (!user) return null
    return (
      <div className="pinboard">
        <div className="pin-card">
          <div className="pin-card-hdr">
            <div className="pin-card-icon notes">📝</div>
            <div><div className="pin-card-title">Notizen</div><div className="pin-card-sub">Tägliche Gedanken & Pläne</div></div>
          </div>
          <textarea className="pin-textarea" placeholder="Was ist heute wichtig..."
            value={pinData.notes}
            onChange={e => setPinData(p => ({ ...p, notes: e.target.value }))} />
        </div>
        <div className="pin-card">
          <div className="pin-card-hdr">
            <div className="pin-card-icon tasks">✅</div>
            <div><div className="pin-card-title">Aufgaben</div><div className="pin-card-sub">To-Do Liste</div></div>
          </div>
          {pinData.tasks.map((task, i) => (
            <div key={i} className="pin-task-row">
              <div className={`pin-task-chk${task.done ? ' checked' : ''}`}
                onClick={() => {
                  const tasks = [...pinData.tasks]; tasks[i].done = !tasks[i].done
                  setPinData(p => ({ ...p, tasks }))
                }}>{task.done ? '✓' : ''}</div>
              <input className={`pin-task-inp${task.done ? ' done-task' : ''}`}
                value={task.text}
                onChange={e => {
                  const tasks = [...pinData.tasks]; tasks[i].text = e.target.value
                  setPinData(p => ({ ...p, tasks }))
                }} />
            </div>
          ))}
          <button className="pin-add-task" onClick={() => setPinData(p => ({ ...p, tasks: [...p.tasks, { text: '', done: false }] }))}>
            + Aufgabe hinzufügen
          </button>
        </div>
        <div className="pin-card">
          <div className="pin-card-hdr">
            <div className="pin-card-icon thoughts">💡</div>
            <div><div className="pin-card-title">Gedanken</div><div className="pin-card-sub">Motivation & Reflexion</div></div>
          </div>
          <textarea className="pin-textarea" placeholder="Was treibt dich an?"
            value={pinData.thoughts}
            onChange={e => setPinData(p => ({ ...p, thoughts: e.target.value }))} />
        </div>
        <button className="pin-save-btn" onClick={() => savePinBoard()}>📌 Speichern</button>
      </div>
    )
  }

  function renderLeader() {
    const allMems = MEMBERS
    let doneQ = 0, bwsTotal = 0
    allMems.forEach(m => {
      const qd = questLoad(m.id)
      QUESTS.forEach(q => { if (qd[q.id]) doneQ++ })
      bwsTotal += bwsLoad(m.id)
    })
    const totalQ = allMems.length * QUESTS.length
    const openQ = totalQ - doneQ
    const T4 = 500000 * allMems.length
    const bwsPct = Math.min((bwsTotal / T4) * 100, 100)
    const today = new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })

    return (
      <div>
        <div className="sec-label">Team-Übersicht · {today}</div>
        <div className="leader-summary">
          <div className="ls-card"><div className="ls-val">{totalQ}</div><div className="ls-lbl">Quests gesamt</div></div>
          <div className="ls-card"><div className="ls-val green">{doneQ}</div><div className="ls-lbl">Erledigt</div></div>
          <div className="ls-card"><div className="ls-val red">{openQ}</div><div className="ls-lbl">Offen</div></div>
          <div className="ls-card">
            <div className="ls-val gold">{fmtBWS(bwsTotal)}</div>
            <div className="ls-lbl">BWS Team</div>
            <div className="ls-bws-bar"><div className="ls-bws-fill" style={{ width: bwsPct.toFixed(1) + '%' }} /></div>
          </div>
        </div>
        <div className="sec-label">Mitglieder</div>
        {allMems.map(m => {
          const qd = questLoad(m.id)
          return (
            <div key={m.id} className="leader-card">
              <div className="leader-av">{initials(m.name)}</div>
              <div className="leader-info">
                <div className="leader-name">{m.name}</div>
                <div className="leader-role">{m.role}</div>
              </div>
              <div className="leader-quests">
                {QUESTS.map(q => (
                  <div key={q.id} className={`lq-dot${qd[q.id] ? ' done' : ''}`}>{qd[q.id] ? '✔' : ''}</div>
                ))}
              </div>
            </div>
          )
        })}
      </div>
    )
  }

  function renderTabContent() {
    switch (currentTab) {
      case 'quests': return renderQuests()
      case 'kpi': return renderKPI()
      case 'stats': return renderStats()
      case 'contacts': return renderContacts()
      case 'pinboard': return renderPinboard()
      case 'leader': return renderLeader()
      default: return null
    }
  }

  // ── MASSNAHMEN PLACEHOLDERS ───────────────────────────────────
  const mnPlaceholders = {
    popa: [
      'z.B. Ich plane mit Max einen Magic Moment und lade ihn zur nächsten Zuführung ein.',
      'z.B. Ich führe mit Lisa das P1-Gespräch und plane gemeinsam mit mir eine Zuführung.',
      'z.B. Ich vereinbare mit Tom ein Cafégespr. und erkläre ihm das Geschäftsmodell.',
    ],
    poku: [
      'z.B. Ich bereite mit meinem Buddy den EOA-Termin mit Sarah vor und übe den Pitch.',
      'z.B. Ich bespreche mit meiner Führungskraft die Strategie für das Gespräch mit Max.',
      'z.B. Ich schicke Lisa die Unterlagen und vereinbare mit ihr ein Folgegespräch.',
    ],
  }

  // ── LOGIN SCREEN ─────────────────────────────────────────────
  if (screen === 'login') {
    return (
      <>
        <div id="loginScreen">
          {!selectedMember ? (
            <>
              <p className="logo">High<span>levels</span></p>
              <div className="team-section">
                {(['kurosch', 'michael'] as const).map(teamKey => {
                  const team = TEAMS[teamKey]
                  const isOpen = openTeam === teamKey
                  return (
                    <div key={teamKey}>
                      <button className={`team-acc-btn${isOpen ? ' open' : ''}`}
                        onClick={() => setOpenTeam(isOpen ? null : teamKey)}>
                        <div className="tacc-left">
                          <div className={`tacc-av ${teamKey}`}>{teamKey === 'kurosch' ? 'K' : 'M'}</div>
                          <div className="tacc-info">
                            <div className="tacc-name">{team.lead.name} CC</div>
                            <div className="tacc-sub">Team {teamKey === 'kurosch' ? 'Kurosch' : 'Michael'}</div>
                          </div>
                        </div>
                        <span className={`tacc-chev${isOpen ? ' open' : ''}`}>▾</span>
                      </button>
                      <div className={`team-members-wrap${isOpen ? ' open' : ''}`}>
                        <div className="team-members">
                          {[team.lead, ...team.members].map(m => (
                            <button key={m.id} className="member-btn" onClick={() => selectMember(m)}>
                              {m.emoji
                                ? <div className="mi emoji-av">{m.emoji}</div>
                                : <div className="mi">{initials(m.name)}</div>
                              }
                              <div className="mb-info">
                                <div className="mb-name">{m.name}</div>
                                <div className="mb-role">{m.role}</div>
                              </div>
                              {m.isLeader && <div className="leader-indicator" />}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </>
          ) : (
            <div style={{ width: '100%', maxWidth: 360, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0 }}>
              <div className="pin-user-card">
                <div className="pin-user-av">{initials(selectedMember.name)}</div>
                <div className="pin-user-info">
                  <div className="pin-user-name">{selectedMember.name}</div>
                  <div className="pin-user-sub">
                    {pinChangeMode
                      ? (pinNewStep === 0 ? 'Neuen PIN eingeben' : 'PIN bestätigen')
                      : 'Bitte PIN eingeben'}
                  </div>
                </div>
              </div>
              <div className="pin-dots">
                {[0, 1, 2, 3].map(i => (
                  <div key={i} className={`pin-dot${i < pinBuf.length ? ' filled' : ''}`} />
                ))}
              </div>
              <div className="pin-pad">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => (
                  <button key={n} className="pk-btn" onClick={() => {
                    if (pinBuf.length >= 4) return
                    const nb = pinBuf + String(n)
                    setPinBuf(nb)
                    if (nb.length === 4) setTimeout(() => tryLoginFromBuf(nb), 60)
                  }}>{n}</button>
                ))}
                <button className="pk-btn pk-icon" onClick={() => {
                  setPinChangeMode(true); setPinBuf(''); setPinNewBuf(''); setPinNewStep(0)
                }}>🔑</button>
                <button className="pk-btn" onClick={() => {
                  if (pinBuf.length >= 4) return
                  const nb = pinBuf + '0'; setPinBuf(nb)
                  if (nb.length === 4) setTimeout(() => tryLoginFromBuf(nb), 60)
                }}>0</button>
                <button className="pk-btn pk-del" onClick={() => setPinBuf(p => p.slice(0, -1))}>⌫</button>
              </div>
              <button className="pin-back-btn" onClick={() => { setSelectedMember(null); setPinBuf('') }}>← Andere Person wählen</button>
            </div>
          )}
        </div>

        {/* COOKIE BANNER */}
        <div className={`cookie-banner${cookieShow ? ' show' : ''}`}>
          <span className="cookie-emoji">🍪</span>
          <div className="cookie-title">Datenschutzhinweis</div>
          <div className="cookie-text">Diese Website verwendet Cookies, um die Nutzung zu analysieren und die App zu verbessern.</div>
          <div className="cookie-btns">
            <button className="ck-btn accept" onClick={() => ckAccept('all')}>Alle akzeptieren</button>
            <button className="ck-btn necessary" onClick={() => ckAccept('necessary')}>Nur notwendige</button>
          </div>
        </div>

        {/* TOAST */}
        <div className={`toast${toast.show ? ' show' : ''}${toast.color ? ' ' + toast.color : ''}`}>{toast.msg}</div>
      </>
    )
  }

  // ── APP SCREEN ────────────────────────────────────────────────
  const isLeader = user && LEADER_IDS.includes(user.id)
  const tabs = [
    { id: 'quests', label: 'Quests', icon: '🏹' },
    { id: 'kpi', label: 'KPIs', icon: '🎯' },
    { id: 'stats', label: 'Stats', icon: '📊' },
    { id: 'contacts', label: 'Kontakte', icon: '👥' },
    { id: 'pinboard', label: 'Board', icon: '📌' },
    ...(isLeader ? [{ id: 'leader', label: 'Team', icon: '👑' }] : []),
  ]

  return (
    <>
      <div className="screen active" id="appScreen">
        <div className="app-header">
          <div className="hl-logo">High<span>levels</span></div>
          <div className="user-chip" onClick={logout}>
            <span>{user?.name}</span>
            <div className="user-av">{user ? initials(user.name) : ''}</div>
          </div>
        </div>
        <div className="dl-strip">
          <div className="dl-inner">
            <span className="dl-label">⏰ Deadline</span>
            <span className={`dl-time${dlUrgent ? ' urgent' : ''}`}>{dlText}</span>
            <div className="dl-bar-wrap"><div className="dl-bar-fill" style={{ width: dlPct + '%' }} /></div>
          </div>
        </div>
        <div className="content-area" key={currentTab}>
          {renderTabContent()}
        </div>
        <div className="bottom-nav">
          {tabs.map(t => (
            <button key={t.id} className={`nbtn${currentTab === t.id ? ' active' : ''}`}
              onClick={() => { setCurrentTab(t.id); setOpenKecId(null) }}>
              <span className="ni">{t.icon}</span>{t.label}
            </button>
          ))}
        </div>
      </div>

      {/* MASSNAHMEN OVERLAY */}
      <div className={`overlay${mnOverlay ? ' open' : ''}`} onClick={e => { if (e.target === e.currentTarget) setMnOverlay(false) }}>
        <div className="sheet">
          <div className="sheet-handle" />
          <div className="sheet-title">
            <span>{mnType === 'popa' ? '🍀' : '⭐️'}</span>
            <span>Maßnahmen {mnType === 'popa' ? 'PoPa' : 'PoKu'}</span>
            <button className="sheet-close" onClick={() => setMnOverlay(false)}>✕</button>
          </div>
          <p style={{ fontSize: '.62rem', color: 'var(--muted)', marginBottom: 11 }}>Vollständige Sätze – was genau planst du?</p>
          <input className="mn-person-input" placeholder={mnType === 'popa' ? 'Name des potentiellen Partners...' : 'Name des potentiellen Kunden...'}
            value={mnPersonVal} onChange={e => setMnPersonVal(e.target.value)} />
          {mnItems.map((item, i) => (
            <div key={i} style={{ marginBottom: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                <span style={{ fontSize: '.7rem', color: 'var(--muted)', width: 15 }}>{i + 1}</span>
                <span style={{ fontSize: '.76rem', fontWeight: 600 }}>Maßnahme {i + 1}</span>
                <span style={{ fontSize: '.55rem', color: 'var(--muted)', marginLeft: 'auto' }}>{item.length} / 200</span>
              </div>
              <textarea className="sheet-textarea" placeholder={mnPlaceholders[mnType][i]} maxLength={200}
                value={item} onChange={e => {
                  const newItems = [...mnItems]; newItems[i] = e.target.value; setMnItems(newItems)
                }} style={{ minHeight: 70 }} />
            </div>
          ))}
          <div className="sheet-actions">
            <button className="sheet-cancel" onClick={() => setMnOverlay(false)}>Abbrechen</button>
            <button className="sheet-save" onClick={saveMassnahmen}>Speichern</button>
          </div>
        </div>
      </div>

      {/* CONTACT FORM OVERLAY */}
      <div className={`overlay${ctFormOverlay ? ' open' : ''}`} onClick={e => { if (e.target === e.currentTarget) setCtFormOverlay(false) }}>
        <div className="sheet">
          <div className="sheet-handle" />
          <div className="sheet-title">
            {ctFormMode === 'edit' ? 'Kontakt bearbeiten' : 'Neuer Kontakt'}
            <button className="sheet-close" onClick={() => setCtFormOverlay(false)}>✕</button>
          </div>
          <div className="sheet-field">
            <label>Emoji</label>
            <div className="emoji-row">
              {CONTACT_EMOJIS.map(e => (
                <button key={e} className={`emoji-btn${ctEmoji === e ? ' selected' : ''}`} onClick={() => setCtEmoji(ctEmoji === e ? '' : e)}>{e}</button>
              ))}
            </div>
          </div>
          <div className="sheet-field"><label>Vorname</label><input className="sheet-input" placeholder="Max" value={ctFirst} onChange={e => setCtFirst(e.target.value)} /></div>
          <div className="sheet-field"><label>Nachname</label><input className="sheet-input" placeholder="Mustermann" value={ctLast} onChange={e => setCtLast(e.target.value)} /></div>
          <div className="sheet-field"><label>Telefon</label><input className="sheet-input" type="tel" placeholder="+49..." value={ctPhone} onChange={e => setCtPhone(e.target.value)} /></div>
          <div className="sheet-field"><label>Geburtstag</label><input className="sheet-input" type="date" value={ctBday} onChange={e => setCtBday(e.target.value)} /></div>
          <div className="sheet-field"><label>Bedarf / Notiz</label><textarea className="sheet-textarea" placeholder="z.B. Altersvorsorge, BU..." value={ctBedarf} onChange={e => setCtBedarf(e.target.value)} /></div>
          <div className="sheet-field">
            <label>Typ</label>
            <div className="type-row">
              <button className={`type-btn popa${ctType === 'popa' ? ' active' : ''}`} onClick={() => setCtType('popa')}>🍀 PoPa</button>
              <button className={`type-btn poku${ctType === 'poku' ? ' active' : ''}`} onClick={() => setCtType('poku')}>⭐️ PoKu</button>
            </div>
          </div>
          <div className="sheet-actions">
            <button className="sheet-cancel" onClick={() => setCtFormOverlay(false)}>Abbrechen</button>
            <button className="sheet-save" onClick={saveContact}>Speichern</button>
          </div>
        </div>
      </div>

      {/* CONTACT DETAIL OVERLAY */}
      <div className={`overlay${ctDetailOverlay ? ' open' : ''}`} onClick={e => { if (e.target === e.currentTarget) setCtDetailOverlay(false) }}>
        <div className="sheet">
          <div className="sheet-handle" />
          {viewCt && (
            <>
              <div className="ct-detail-row">
                <div className="ct-detail-av">{viewCt.emoji || initials(`${viewCt.first} ${viewCt.last}`)}</div>
                <div>
                  <div className="ct-detail-name">{viewCt.first} {viewCt.last}</div>
                  <div className="ct-detail-meta">
                    {viewCt.phone}{viewCt.bday ? ` · ${fmtDate(viewCt.bday)}` : ''}{viewCt.bedarf ? ` · ${viewCt.bedarf}` : ''}
                  </div>
                </div>
              </div>
              <div className="ct-detail-actions">
                <button className="cta-btn" onClick={exportVCard}>💾 vCard</button>
                <button className="cta-btn" onClick={() => { setCtDetailOverlay(false); openContactModal(viewCt.id) }}>✏️ Bearbeiten</button>
                <button className="cta-btn danger" onClick={() => delCt(viewCt.id)}>🗑️ Löschen</button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* AZ CONSENT MODAL */}
      <div className={`overlay${azConsentModal ? ' open' : ''}`}>
        <div className="sheet">
          <div className="sheet-handle" />
          <div style={{ textAlign: 'center', marginBottom: 16 }}>
            <div style={{ fontSize: '2.4rem' }}>🛡️</div>
            <div style={{ fontFamily: 'Bebas Neue', fontSize: '1.3rem', letterSpacing: '.07em', marginTop: 8 }}>Neuer Monat</div>
          </div>
          <div style={{ fontSize: '.78rem', fontWeight: 700, marginBottom: 8 }}>Hinweis gemäß Arbeitsschutzgesetz</div>
          <div className="az-consent-list">
            Gemäß §§ 3, 4 ArbSchG und der EU-DSGVO bist du darauf hingewiesen, dass folgende Leistungsdaten erfasst werden:<br /><br />
            • KPI-Fortschritt (wöchentlich)<br />
            • Quest-Abschlüsse (täglich)<br />
            • BWS-Daten (monatlich)<br /><br />
            Die Nutzung ist freiwillig. Daten werden nur lokal gespeichert.
          </div>
          <button className="sheet-save" style={{ width: '100%' }} onClick={() => {
            lsSet(azConsentCk, true); setAzConsentModal(false)
            doMonthReset(azConsentCur); showToast('📅 Neuer Monat - BWS zurückgesetzt')
          }}>Verstanden & fortfahren</button>
        </div>
      </div>

      {/* NOTIF PROMPT */}
      <div className={`notif-prompt${notifShow ? ' show' : ''}`}>
        <div className="np-title">🔔 Erinnerungen aktivieren?</div>
        <div className="np-text">Erhalte täglich motivierende Push-Benachrichtigungen und Erinnerungen bei offenen Quests.</div>
        <div className="np-btns">
          <button className="np-btn no" onClick={() => { setNotifShow(false); lsSet('hl_notif_asked', true) }}>Nein danke</button>
          <button className="np-btn yes" onClick={() => {
            setNotifShow(false); lsSet('hl_notif_asked', true)
            if ('Notification' in window) {
              Notification.requestPermission().then(perm => {
                if (perm === 'granted') {
                  lsSet('hl_notif', true); scheduleMotiNotifs()
                  showToast('📣 Erinnerungen aktiviert!', 'green')
                }
              })
            }
          }}>Ja, aktivieren</button>
        </div>
      </div>

      {/* TOAST */}
      <div className={`toast${toast.show ? ' show' : ''}${toast.color ? ' ' + toast.color : ''}`}>{toast.msg}</div>

      {/* XP POP */}
      <div className={`xp-pop${xpPop.show ? ' show' : ''}`}>{xpPop.txt}</div>
    </>
  )
}
