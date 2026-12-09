'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import { byDay, byTeam, monthToDate, topModels, type DailySpendRow } from '@/lib/aggregate'
import { BarList, LineChart } from '@/components/charts'
import { Brand } from '@/components/brand'

interface TeamTotal { team: string; cost_usd: number; updated_at: string }
const usd = (n: number) => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

function SignIn() {
  const [email, setEmail] = useState('platform@demo.test')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  return (
    <form className="card signin" onSubmit={async (e) => {
      e.preventDefault()
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      setError(error ? error.message : null)
    }}>
      <Brand />
      <h1>AI token usage</h1>
      <p className="muted">Sign in to see spend for your team.</p>
      <label>Email<input value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" /></label>
      <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" /></label>
      <button type="submit">Sign in</button>
      {error && <p role="alert" className="error">{error}</p>}
    </form>
  )
}

function Dashboard({ session }: { session: Session }) {
  const [rows, setRows] = useState<DailySpendRow[]>([])
  const [totals, setTotals] = useState<Record<string, TeamTotal>>({})
  const [error, setError] = useState<string | null>(null)
  const meta = session.user.app_metadata as { team?: string; app_role?: string }

  const load = useCallback(async () => {
    const since = new Date(Date.now() - 35 * 86_400_000).toISOString().slice(0, 10)
    const [spend, live] = await Promise.all([
      supabase.from('daily_spend').select('*').gte('day', since).limit(5000),
      supabase.from('team_totals').select('team,cost_usd,updated_at'),
    ])
    if (spend.error || live.error) return setError((spend.error ?? live.error)!.message)
    setRows(spend.data as DailySpendRow[])
    setTotals(Object.fromEntries((live.data as TeamTotal[]).map((t) => [t.team, t])))
  }, [])

  useEffect(() => {
    // team_totals changes after every rollup refresh; RLS filters what this user may hear.
    // Load once the channel is subscribed so a change between load and subscribe is not missed.
    const channel = supabase.channel('totals')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'team_totals' }, (change) => {
        const t = change.new as TeamTotal
        if (change.eventType === 'DELETE') void load()
        else setTotals((prev) => ({ ...prev, [t.team]: t }))
      })
      .subscribe((status) => { if (status === 'SUBSCRIBED') void load() })
    return () => { void supabase.removeChannel(channel) }
  }, [load])

  const live = Object.values(totals)
  const liveTotal = live.reduce((s, t) => s + Number(t.cost_usd), 0)
  const updated = live.map((t) => t.updated_at).sort().at(-1)
  const teams = useMemo(() => byTeam(rows).map((t) => ({ label: t.team, cost: t.cost })), [rows])
  const days = useMemo(() => byDay(rows, 30), [rows])
  const models = useMemo(() => topModels(rows, 10), [rows])

  return (
    <main className="dash">
      <header>
        <div>
          <Brand />
          <h1>AI token usage</h1>
          <p className="muted">
            {meta.app_role === 'finance' ? 'All teams (finance)' : `Team: ${meta.team ?? 'none assigned'}`} · {session.user.email}
          </p>
        </div>
        <button className="ghost" onClick={() => supabase.auth.signOut()}>Sign out</button>
      </header>
      {error && <p role="alert" className="error">{error}</p>}
      <section className="kpis">
        <div className="card"><div className="kpi-label">Spend this month (live)</div><div className="kpi">{usd(liveTotal)}</div>
          <div className="muted small">{updated ? `Updated ${new Date(updated).toLocaleTimeString()}` : 'Waiting for the first rollup'}</div></div>
        <div className="card"><div className="kpi-label">Month to date (rollup)</div><div className="kpi">{usd(monthToDate(rows))}</div>
          <div className="muted small">From daily_spend</div></div>
      </section>
      <section className="grid">
        <div className="card"><h2>By team, this month</h2><BarList items={teams} /></div>
        <div className="card"><h2>By day, last 30 days</h2><LineChart points={days} /></div>
        <div className="card wide"><h2>Top models, this month</h2><BarList items={models} /></div>
      </section>
    </main>
  )
}

export default function Page() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])
  if (session === undefined) return null
  return session ? <Dashboard session={session} /> : <SignIn />
}
