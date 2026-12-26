import { useState } from 'react'
import { useHydrated } from '../../lib/hydration'
import { useT } from '../../lib/i18n'
import { supabase } from '../../lib/supabase'

const NETWORKS: { key: 'whatsapp' | 'facebook' | 'x' | 'telegram'; label: string; url: (u: string, title: string) => string; className: string }[] = [
  { key: 'whatsapp', label: 'WhatsApp', url: (u: string, title: string) => `https://wa.me/?text=${encodeURIComponent(`${title} ${u}`)}`, className: 'hover:border-[#25D366] hover:text-[#128C7E]' },
  { key: 'facebook', label: 'Facebook', url: (u: string) => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(u)}`, className: 'hover:border-[#1877F2] hover:text-[#1877F2]' },
  { key: 'x', label: 'X', url: (u: string, title: string) => `https://twitter.com/intent/tweet?url=${encodeURIComponent(u)}&text=${encodeURIComponent(title)}`, className: 'hover:border-delvis-ink hover:text-delvis-ink' },
  { key: 'telegram', label: 'Telegram', url: (u: string, title: string) => `https://t.me/share/url?url=${encodeURIComponent(u)}&text=${encodeURIComponent(title)}`, className: 'hover:border-[#229ED9] hover:text-[#229ED9]' },
] as const

const chip = 'inline-flex items-center gap-1.5 rounded-full border border-delvis-line px-3 py-1.5 text-xs font-semibold text-delvis-mute transition-colors'
type Channel = 'whatsapp' | 'facebook' | 'x' | 'telegram' | 'copy_link' | 'native_share'

function record(articleId: string, channel: Channel, eventType: 'share_click' | 'share_complete') {
  void supabase.rpc('record_article_share_event', { p_content_item_id: articleId, p_channel: channel, p_event_type: eventType })
    .then(({ error }) => { if (error) console.error('Falha ao registar partilha:', error) })
}

export default function ShareButtons({ title, articleId }: { title: string; articleId: string }) {
  const t = useT()
  const hydrated = useHydrated()
  const [copied, setCopied] = useState(false)
  const canShareNatively = hydrated && typeof navigator !== 'undefined' && typeof navigator.share === 'function'

  const trackedUrl = (channel: Channel) => {
    const url = new URL(window.location.href)
    url.hash = ''
    url.searchParams.set('utm_source', 'footballfront')
    url.searchParams.set('utm_medium', 'share')
    url.searchParams.set('utm_campaign', 'article')
    url.searchParams.set('utm_content', channel)
    return url.toString()
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(trackedUrl('copy_link'))
      record(articleId, 'copy_link', 'share_click')
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      window.prompt(t('copyLink'), trackedUrl('copy_link'))
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2" aria-label={t('shareArticle')} role="group">
      <span className="mr-1 text-[11px] font-bold uppercase tracking-[0.16em] text-delvis-mute">{t('share')}</span>
      {canShareNatively && (
        <button type="button" onClick={() => void navigator.share({ title, url: trackedUrl('native_share') }).then(() => record(articleId, 'native_share', 'share_complete')).catch(() => {})} className={`${chip} border-delvis-ink bg-delvis-ink text-white hover:bg-delvis-teal`}>
          <ShareIcon /> {t('share')}
        </button>
      )}
      {NETWORKS.map((n) => (
        <button key={n.key} type="button" onClick={() => {
          record(articleId, n.key, 'share_click')
          window.open(n.url(trackedUrl(n.key), title), '_blank', 'noopener,noreferrer,width=640,height=560')
        }} className={`${chip} ${n.className}`}>{n.label}</button>
      ))}
      <button type="button" onClick={() => void copyLink()} className={`${chip} hover:border-delvis-teal hover:text-delvis-teal`}>
        {copied ? `✓ ${t('linkCopied')}` : t('copyLink')}
      </button>
    </div>
  )
}

function ShareIcon() {
  return <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v14" /></svg>
}
