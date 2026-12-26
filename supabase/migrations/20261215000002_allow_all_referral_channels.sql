-- Permite atribuir visitas vindas de links copiados e da partilha nativa.
create or replace function public.record_article_share_event(p_content_item_id uuid, p_channel text, p_event_type text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_channel not in ('whatsapp','facebook','x','telegram','copy_link','native_share') then
    raise exception 'Invalid share channel';
  end if;
  if p_event_type not in ('share_click','share_complete','referral_visit') then
    raise exception 'Invalid share event type';
  end if;
  if not exists (
    select 1 from public.content_items
    where id = p_content_item_id and status = 'published'
  ) then
    return;
  end if;
  insert into public.article_share_events (content_item_id, channel, event_type)
  values (p_content_item_id, p_channel, p_event_type);
end;
$$;
revoke all on function public.record_article_share_event(uuid,text,text) from public;
grant execute on function public.record_article_share_event(uuid,text,text) to anon, authenticated;
