// ── MEMBER & TEAM DATA ───────────────────────────────────────
export interface Member {
  id: number
  name: string
  role: string
  pin: string
  emoji?: string
  isLeader?: boolean
  teamKey: 'kurosch' | 'michael'
}

export const TEAMS_RAW = {
  kurosch: {
    lead:    { id: 14, name: 'Kurosch',   role: 'CC',      pin: '1414', isLeader: true, teamKey: 'kurosch' as const },
    members: [
      { id: 13, name: 'Sepehr',    role: 'SC',      pin: '1313', isLeader: true, teamKey: 'kurosch' as const },
      { id: 12, name: 'Javier',    role: 'SC',      pin: '0000', isLeader: true, teamKey: 'kurosch' as const },
      { id: 1,  name: 'Gian Luca', role: 'JC',      pin: '1111', teamKey: 'kurosch' as const },
      { id: 15, name: 'Max',       role: 'Trainee', pin: '1515', teamKey: 'kurosch' as const },
      { id: 16, name: 'Laurin',    role: 'Trainee', pin: '1616', teamKey: 'kurosch' as const },
      { id: 9,  name: 'Niklas',    role: 'Trainee', pin: '9999', teamKey: 'kurosch' as const },
      { id: 10, name: 'Bedirhan',  role: 'Trainee', pin: '1010', teamKey: 'kurosch' as const },
      { id: 11, name: 'Gregor',    role: 'Trainee', pin: '1100', teamKey: 'kurosch' as const },
    ],
  },
  michael: {
    lead:    { id: 20, name: 'Michael', role: 'CC',      pin: '2020', isLeader: true, teamKey: 'michael' as const },
    members: [
      { id: 21, name: 'Elias',   role: 'JC',      pin: '2121', teamKey: 'michael' as const },
      { id: 6,  name: 'Luca',    role: 'Trainee', pin: '6666', teamKey: 'michael' as const },
      { id: 22, name: 'Karsten', role: 'JC',      pin: '2222', teamKey: 'michael' as const },
      { id: 23, name: 'Nick',    role: 'Trainee', pin: '2323', teamKey: 'michael' as const },
      { id: 24, name: 'Arthur',  role: 'JC',      pin: '2424', teamKey: 'michael' as const },
      { id: 25, name: 'Jan',     role: 'Trainee', pin: '2525', teamKey: 'michael' as const },
      { id: 26, name: 'Janning', role: 'JC',      pin: '2626', teamKey: 'michael' as const },
      { id: 27, name: 'Dennis',  role: 'Trainee', pin: '2727', teamKey: 'michael' as const },
      { id: 28, name: 'Furkan',  role: 'Trainee', pin: '2828', teamKey: 'michael' as const },
    ],
  },
}

export const TEAMS = TEAMS_RAW

// Flat member list (deduped)
const _seen = new Set<number>()
export const MEMBERS: Member[] = []
;[TEAMS_RAW.kurosch.lead, ...TEAMS_RAW.kurosch.members,
  TEAMS_RAW.michael.lead, ...TEAMS_RAW.michael.members].forEach(m => {
  if (!_seen.has(m.id)) { _seen.add(m.id); MEMBERS.push(m) }
})

// Javier (12), Sepehr (13), Kurosch (14), Michael (20) haben Leader-Ansicht
export const LEADER_IDS = [12, 13, 14, 20]

// ── KPI DATA ─────────────────────────────────────────────────
export interface KPI {
  id: string
  name: string
  target: number
  pts: number
  cat: 'high' | 'mid' | 'ursachen'
  placeholder: string
  isSlider?: boolean
}

export const KPIS: KPI[] = [
  { id: 'partnertreffen', name: 'Potentielle Partner Treffen', target: 10, pts: 50,  cat: 'high',     placeholder: 'Name des Partners' },
  { id: 'eoa_kunden',     name: 'EOA Kunden (Pitch Kunde)',    target: 3,  pts: 30,  cat: 'high',     placeholder: 'Name des Kunden' },
  { id: 'eoa_partner',    name: 'EOA Partner (Pitch Partner)', target: 1,  pts: 25,  cat: 'high',     placeholder: 'Name des Partners' },
  { id: 'umsatz_eigen',   name: 'Umsatztermine EV T1–T3',     target: 5,  pts: 40,  cat: 'high',     placeholder: 'Name + Termindetail' },
  { id: 'umsatz_team',    name: 'Umsatztermine TV T1–T3',     target: 8,  pts: 35,  cat: 'high',     placeholder: 'Name + Termindetail' },
  { id: 'neukontakte',    name: 'Neukontakte',                 target: 5,  pts: 10,  cat: 'mid',      placeholder: 'Name des Neukontakts' },
  { id: 'event',          name: 'Event',                       target: 3,  pts: 15,  cat: 'mid',      placeholder: 'Eventname / Person' },
  { id: 'zufuehrung',     name: 'Zuführung',                   target: 1,  pts: 20,  cat: 'mid',      placeholder: 'Name des Zuführers' },
  { id: 'einladungen',    name: 'Einladungen zu Zuführungen',  target: 3,  pts: 10,  cat: 'mid',      placeholder: 'Name + Detail' },
  { id: 'empfehlung',     name: 'Empfehlung erfragen',         target: 3,  pts: 10,  cat: 'mid',      placeholder: 'Von wem / für wen' },
  { id: 'ausbildung',     name: 'Ausbildung',                  target: 3,  pts: 15,  cat: 'mid',      placeholder: 'Name des Auszubildenden' },
  { id: 'cafe',           name: 'Café­gespräche',              target: 5,  pts: 12,  cat: 'ursachen', placeholder: 'Name der Person' },
  { id: 'tel_5h',         name: 'Stunden Telefonieren',        target: 5,  pts: 8,   cat: 'ursachen', placeholder: '', isSlider: true },
  { id: 'wuc_30',         name: 'Warm Up Calls (bis 30x)',     target: 30, pts: 20,  cat: 'ursachen', placeholder: '', isSlider: true },
]

export const MAX_PTS = KPIS.reduce((s, k) => s + k.pts, 0)

// ── QUEST DATA ───────────────────────────────────────────────
export interface Quest {
  id: string
  name: string
  desc: string
  xp: number
  icon: string
}

export const QUESTS: Quest[] = [
  { id: 'prozessliste',     name: 'Prozessliste',         desc: 'Tägliche Prozessliste abarbeiten',                  xp: 50, icon: '📋' },
  { id: 'potential_planer', name: 'Potential Planer',     desc: 'Potential Planer ausgefüllt und aktualisiert',      xp: 50, icon: '🗺️' },
  { id: 'massnahmen_popa',  name: '3 Maßnahmen PoPa',    desc: '3 konkrete Maßnahmen für Potentielle Partner',      xp: 75, icon: '🍀' },
  { id: 'massnahmen_poku',  name: '3 Maßnahmen PoKu',    desc: '3 konkrete Maßnahmen für Potentielle Kunden',       xp: 75, icon: '⭐️' },
]

export const TOTAL_XP = QUESTS.reduce((s, q) => s + q.xp, 0)

// ── BWS TEAM CONFIG ──────────────────────────────────────────
export interface BwsChallenge {
  threshold: number
  label: string
  icon: string
  badge: string
}

export interface TeamConfig {
  bwsMax: number
  bwsMarks: { pct: number; label: string }[]
  bwsChallenges: BwsChallenge[]
}

export const TEAM_CONFIG: Record<string, TeamConfig> = {
  kurosch: {
    bwsMax: 500000,
    bwsMarks: [
      { pct: 15, label: '75K' },
      { pct: 30, label: '150K' },
      { pct: 50, label: '250K' },
    ],
    bwsChallenges: [
      { threshold: 75000,  label: '100€ Bonus',             icon: '💰', badge: 'bws-badge' },
      { threshold: 150000, label: '200€ Bonus gesamt',       icon: '💰', badge: 'bws-badge' },
      { threshold: 250000, label: 'Diplomat Kugelschreiber', icon: '🖊️', badge: 'bws-badge prem' },
      { threshold: 500000, label: 'Montblanc Kugelschreiber',icon: '🖊️', badge: 'bws-badge ultra' },
    ],
  },
  michael: {
    bwsMax: 500000,
    bwsMarks: [
      { pct: 50, label: '250K' },
    ],
    bwsChallenges: [
      { threshold: 250000, label: 'Diplomat Kugelschreiber', icon: '🖊️', badge: 'bws-badge prem' },
      { threshold: 500000, label: 'Montblanc Kugelschreiber',icon: '🖊️', badge: 'bws-badge ultra' },
    ],
  },
}

// ── MOTIVATIONAL MESSAGES ────────────────────────────────────
export const MOTI_MSGS = [
  'Zeit für einen neuen Kontakt 👀 Wer steht heute noch auf deiner Liste?',
  'Mission Check 🔥 Hast du heute schon eine PoPa oder PoKu erledigt?',
  'Highlevels Reminder 🚀 Gewinner telefonieren mehr als andere.',
  'Reality Check ☎️ Ein Call kann alles verändern.',
  'Vertrieb schläft nicht 😏 Wer ist dein nächster Kunde?',
  'Quest Alarm 🎯 Noch offene Missionen warten auf dich.',
  'Dein Team zählt auf dich ⚡ Jeder Call bringt dich näher ans Ziel.',
  'Top-Performer sind jetzt aktiv 📊 Was ist dein nächster Schritt?',
  'Highlevels Daily Push 🏆 Wer heute hustlet, feiert morgen.',
  '5 Minuten reichen 📲 Ruf jetzt jemanden an.',
]

export const CONTACT_EMOJIS = ['😀','😃','😍','🤩','🤗','😊','😇','🤔','🙏','👋','🌟','🔥']
