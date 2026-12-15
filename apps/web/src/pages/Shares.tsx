import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'

type Article = { id: string; title: string | null; published_at: string | null; published_url: string | null; view_count: number }
type ShareEvent = { id: string; content_item_id: string; channel: string; event_type: 'share_click' | 'share_complete' | 'referral_visit'; created_at: string }
type Period = '7' | '30' | 'all'

const CHANNELS: Record<string, string> = {
  whatsapp: 'WhatsApp', facebook: 'Facebook', x: 'X', telegram: 'Telegram',
  copy_link: 'Link copiado', native_share: 'Partilha nativa',
}

async function loadAnalytics(period: Period) {
  const since = period === 'all' ? null : new Date(Date.now() - Number(period) * 86400000).toISOString()
  const articlesResult = await supabase.from('content_items')
    .select('id,title,published_at,published_url,view_count')
    .eq('status', 'published').order('published_at', { ascending: false }).limit(1000)
  if (articlesResult.error) throw new Error(articlesResult.error.message)

  const events: ShareEvent[] = []
  for (let from = 0; ; from += 1000) {
    let query = supabase.from('article_share_events').select('*').order('created_at', { ascending: false }).range(from, from + 999)
    if (since) query = query.gte('created_at', since)
    const result = await query
    if (result.error) throw new Error(result.error.message)
    events.push(...(result.data as unknown as ShareEvent[]))
    if (result.data.length < 1000) break
  }
  return { articles: articlesResult.data as Article[], events }
}

export default function Shares() {
  const [period, setPeriod] = useState<Period>('30')
  const { data, isLoading, error } = useQuery({ queryKey: ['share-analytics', period], queryFn: () => loadAnalytics(period), refetchInterval: 60000 })
  const stats = useMemo(() => {
    const events = data?.events ?? []
    const shares = events.filter((e) => e.event_type === 'share_click' || e.event_type === 'share_complete')
    const referrals = events.filter((e) => e.event_type === 'referral_visit')
    const byChannel = Object.keys(CHANNELS).map((channel) => ({
      channel,
      count: shares.filter((e) => e.channel === channel).length,
      visits: referrals.filter((e) => e.channel === channel).length,
    })).filter((x) => x.count || x.visits)
    const byArticle = (data?.articles ?? []).map((article) => {
      const articleEvents = events.filter((e) => e.content_item_id === article.id)
      return {
        ...article,
        shares: articleEvents.filter((e) => e.event_type === 'share_click' || e.event_type === 'share_complete').length,
        visits: articleEvents.filter((e) => e.event_type === 'referral_visit').length,
        channels: Object.keys(CHANNELS).map((channel) => ({
          channel,
          count: articleEvents.filter((e) => e.channel === channel && e.event_type !== 'referral_visit').length,
          visits: articleEvents.filter((e) => e.channel === channel && e.event_type === 'referral_visit').length,
        })).filter((x) => x.count || x.visits),
      }
    }).sort((a, b) => b.shares - a.shares)
    return { total: shares.length, referrals: referrals.length, byChannel, byArticle }
  }, [data])

  if (isLoading) return <p className="text-slate-500">A carregar estatísticas de partilhas…</p>
  if (error) return <p className="text-red-600">Erro: {(error as Error).message}</p>

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Partilhas das publicações</h2>
          <p className="text-sm text-slate-500">Cliques nos canais, cópias de link e visitas atribuídas a links partilhados.</p>
        </div>
        <select value={period} onChange={(e) => setPeriod(e.target.value as Period)} className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
          <option value="7">Últimos 7 dias</option>
          <option value="30">Últimos 30 dias</option>
          <option value="all">Todo o período</option>
        </select>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Metric label="Partilhas iniciadas" value={stats.total} />
        <Metric label="Visitas por links partilhados" value={stats.referrals} />
        <Metric label="Publicações analisadas" value={data?.articles.length ?? 0} />
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <h3 className="mb-3 font-semibold text-slate-900">Canais de divulgação</h3>
        {stats.byChannel.length === 0 ? <p className="text-sm text-slate-500">Ainda não existem eventos neste período. Os dados começam a ser recolhidos a partir da activação do sistema.</p> : (
          <div className="space-y-3">
            {stats.byChannel.map((item) => (
              <div key={item.channel}>
                <div className="flex justify-between gap-3 text-sm"><span>{CHANNELS[item.channel]}</span><strong>{item.count} partilhas · {item.visits} visitas</strong></div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-emerald-600" style={{ width: `${stats.total ? item.count / stats.total * 100 : 0}%` }} /></div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-4 py-3 font-semibold text-slate-900">Desempenho por publicação</div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Publicação</th><th className="px-4 py-3">Partilhas</th><th className="px-4 py-3">Visitas atribuídas</th><th className="px-4 py-3">Visualizações</th><th className="px-4 py-3">Canais</th></tr></thead>
            <tbody>{stats.byArticle.map((article) => (
              <tr key={article.id} className="border-t border-slate-100 align-top">
                <td className="max-w-sm px-4 py-3"><div className="font-medium text-slate-800">{article.title ?? 'Sem título'}</div>{article.published_url && <a href={article.published_url} target="_blank" rel="noreferrer" className="text-xs text-blue-600 hover:underline">Abrir artigo</a>}</td>
                <td className="px-4 py-3 font-semibold tabular-nums">{article.shares}</td>
                <td className="px-4 py-3 tabular-nums">{article.visits}</td>
                <td className="px-4 py-3 tabular-nums">{article.view_count ?? 0}</td>
                <td className="px-4 py-3 text-xs text-slate-600">{article.channels.length ? article.channels.map((c) => `${CHANNELS[c.channel]}: ${c.count}${c.visits ? ` (+${c.visits} visitas)` : ''}`).join(' · ') : '—'}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </section>
      <p className="text-xs text-slate-500">“Partilhas” mede cliques nos botões e cópias concluídas; não confirma o envio da mensagem. As visitas são atribuídas quando alguém abre o link identificado com o canal. Os dados anteriores à activação não estão disponíveis.</p>
    </div>
  )
}

function Metric({ label, value }: { label: string; value: number }) {
  return <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"><p className="text-sm text-slate-500">{label}</p><p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">{value.toLocaleString('pt-MZ')}</p></div>
}
