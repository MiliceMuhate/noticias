-- Registo de partilhas e visitas atribuídas a cada publicação.
create table if not exists public.article_share_events (
  id uuid primary key default gen_random_uuid(),
  content_item_id uuid not null references public.content_items(id) on delete cascade,
  channel text not null check (channel in ('whatsapp','facebook','x','telegram','copy_link','native_share')),
  event_type text not null check (event_type in ('share_click','share_complete','referral_visit')),
  created_at timestamptz not null default now()
);
create index if not exists article_share_events_article_created_idx on public.article_share_events (content_item_id, created_at desc);
create index if not exists article_share_events_channel_created_idx on public.article_share_events (channel, created_at desc);
alter table public.article_share_events enable row level security;
grant select on public.article_share_events to authenticated;
create policy "article shares: operator select" on public.article_share_events
  for select to authenticated using (public.is_operator());
create or replace function public.record_article_share_event(p_content_item_id uuid, p_channel text, p_event_type text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_channel not in ('whatsapp','facebook','x','telegram','copy_link','native_share') then raise exception 'Invalid share channel'; end if;
  if p_event_type not in ('share_click','share_complete','referral_visit') then raise exception 'Invalid share event type'; end if;
  if not exists (select 1 from public.content_items where id = p_content_item_id and status = 'published') then return; end if;
  insert into public.article_share_events (content_item_id, channel, event_type) values (p_content_item_id, p_channel, p_event_type);
end;
$$;
revoke all on function public.record_article_share_event(uuid,text,text) from public;
grant execute on function public.record_article_share_event(uuid,text,text) to anon, authenticated;
