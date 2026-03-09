# Highlevels — Next.js

Life & Sales Tracker für Team Highlevel (TauRes).

## Setup

```bash
npm install
npm run dev
```

## Deploy zu Vercel

```bash
# 1. GitHub Repo erstellen und pushen
# 2. In Vercel: "New Project" → GitHub Repo importieren
# 3. Framework: Next.js (wird auto-erkannt)
# 4. Deploy klicken
```

## Struktur

```
/app
  layout.tsx          ← Root Layout (Fonts, Meta)
  page.tsx            ← Einstiegspunkt
  globals.css         ← Alle CSS Styles
  HighlevelsApp.tsx   ← Haupt-App (Client Component)
  /api/data
    route.ts          ← API Route (GET/POST für Cloud Sync)
/lib
  constants.ts        ← Teams, Members, KPIs, Quests Daten
  storage.ts          ← localStorage Helpers & Types
```

## Supabase Backend einbinden

1. Supabase Projekt erstellen auf [supabase.com](https://supabase.com)
2. SQL in Supabase ausführen:

```sql
CREATE TABLE user_data (
  user_id     INT PRIMARY KEY,
  kpi         JSONB DEFAULT '{}',
  quests      JSONB DEFAULT '{}',
  massnahmen  JSONB DEFAULT '{}',
  bws         JSONB DEFAULT '{}',
  xp          INT DEFAULT 0,
  streak      JSONB DEFAULT '{"count":0,"lastDay":""}',
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

-- RLS aktivieren
ALTER TABLE user_data ENABLE ROW LEVEL SECURITY;
-- Service Role hat vollen Zugriff (API Route)
```

3. `.env.local` befüllen:
```
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

4. In `app/api/data/route.ts` den `store` durch Supabase-Client ersetzen.
5. In Vercel Environment Variables die gleichen Keys eintragen.

## Features

- 🔐 PIN-Login pro Mitglied (anpassbar)
- ✅ Quest-Tracking (täglich, mit XP & Streak)
- 📊 KPI-Tracker (wöchentlich, mit Punkte-System)
- 📈 BWS-Monatsziel mit Challenge-Stufen
- 👥 Kontakte (PoPa / PoKu)
- 📌 Pinboard (Notizen, Tasks, Gedanken)
- 👑 Leader-Ansicht (Team-Übersicht)
- ☁️ Cloud Sync (fire-and-forget, localStorage als Source of Truth)
