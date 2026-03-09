import { NextRequest, NextResponse } from 'next/server'

// ── MEMBER IDs ────────────────────────────────────────────────
const ALL_MEMBER_IDS = [1, 6, 9, 10, 11, 12, 13, 14, 15, 16, 20, 21, 22, 23, 24, 25, 26, 27, 28]

// ── STORAGE ADAPTER ──────────────────────────────────────────
// Currently uses in-memory storage as placeholder.
// TODO: Replace with Supabase client when ready.
// 
// To migrate to Supabase:
// 1. npm install @supabase/supabase-js
// 2. Add NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to .env.local
// 3. Replace the storage functions below with Supabase queries
//
// Schema (Supabase):
//   CREATE TABLE user_data (
//     user_id     INT PRIMARY KEY,
//     kpi         JSONB DEFAULT '{}',
//     quests      JSONB DEFAULT '{}',
//     massnahmen  JSONB DEFAULT '{}',
//     bws         JSONB DEFAULT '{}',
//     xp          INT DEFAULT 0,
//     streak      JSONB DEFAULT '{"count":0,"lastDay":""}',
//     updated_at  TIMESTAMPTZ DEFAULT NOW()
//   );

type UserRecord = {
  kpi: Record<string, unknown>
  quests: Record<string, unknown>
  massnahmen: Record<string, unknown>
  bws: Record<string, unknown>
  xp: number
  streak: string
}

// In-memory fallback (resets on serverless cold start — use Supabase for persistence)
const store = new Map<number, UserRecord>()

function getUser(uid: number): UserRecord {
  if (!store.has(uid)) {
    store.set(uid, { kpi: {}, quests: {}, massnahmen: {}, bws: {}, xp: 0, streak: '{"count":0,"lastDay":""}' })
  }
  return store.get(uid)!
}

// ── GET ───────────────────────────────────────────────────────
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const action = searchParams.get('action')
  const userId = parseInt(searchParams.get('userId') || '0')

  try {
    if (action === 'getUser' && userId) {
      const u = getUser(userId)
      return NextResponse.json(u)
    }

    if (action === 'getAll') {
      const result: Record<number, UserRecord> = {}
      for (const uid of ALL_MEMBER_IDS) {
        result[uid] = getUser(uid)
      }
      return NextResponse.json(result)
    }
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }

  return NextResponse.json({ error: 'Unknown action' }, { status: 400 })
}

// ── POST ──────────────────────────────────────────────────────
export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { action, userId, weekKey, dayKey, monthKey, data } = body

    if (!userId) return NextResponse.json({ error: 'Missing userId' }, { status: 400 })

    const u = getUser(userId)

    if (action === 'saveKPI') {
      u.kpi[weekKey] = typeof data === 'string' ? data : JSON.stringify(data)
      return NextResponse.json({ ok: true })
    }

    if (action === 'saveQuests') {
      u.quests[dayKey] = typeof data === 'string' ? data : JSON.stringify(data)
      return NextResponse.json({ ok: true })
    }

    if (action === 'saveMassnahmen') {
      u.massnahmen[dayKey] = typeof data === 'string' ? data : JSON.stringify(data)
      return NextResponse.json({ ok: true })
    }

    if (action === 'saveXP') {
      u.xp = data.xp ?? 0
      u.streak = typeof data.streak === 'string' ? data.streak : JSON.stringify(data.streak)
      return NextResponse.json({ ok: true })
    }

    if (action === 'saveBWS') {
      u.bws[monthKey] = data
      return NextResponse.json({ ok: true })
    }
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }

  return NextResponse.json({ error: 'Unknown action' }, { status: 400 })
}

// ── OPTIONS (CORS) ────────────────────────────────────────────
export async function OPTIONS() {
  return new NextResponse(null, {
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  })
}
