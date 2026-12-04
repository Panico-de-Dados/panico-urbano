alter table public.reports
  add column anonymous boolean,
  add column verified boolean not null default false;

alter table public.reports drop constraint photo_owner_path;
alter table public.reports add constraint report_photo_path check (
  photo_path is null
  or photo_path = 'report/' || id::text || '/photo'
  or (anonymous is null and photo_path = owner_id::text || '/' || id::text || '/photo')
);

-- Existing reports retain their original attribution and photo paths.
drop policy read_reports on public.reports;
create policy read_own_or_admin_reports on public.reports
for select to authenticated
using (owner_id = (select auth.uid()) or (select private.is_admin()));
revoke select on public.reports from public, anon;

-- This projection is the only cross-account read. It exposes only submitted rows.
create view public.visible_reports with (security_barrier = true) as
select r.id, r.protocol, r.category, r.title, r.description, r.neighborhood,
  r.latitude, r.longitude, r.status, r.moderation, r.anonymous, r.verified,
  r.photo_path, r.illustrative, r.created_at, r.updated_at,
  case when r.owner_id = (select auth.uid()) or (select private.is_admin())
    then r.owner_id end as owner_id,
  case when r.anonymous is false or (select private.is_admin())
    then p.name end as author_name
from public.reports r
join public.profiles p on p.id = r.owner_id
where (select auth.uid()) is not null and r.submitted and (
  r.moderation = 'Publicada'
  or r.owner_id = (select auth.uid())
  or (select private.is_admin())
);
revoke all on public.visible_reports from public, anon, authenticated;
grant select on public.visible_reports to authenticated;

drop policy read_history on public.report_history;
create policy read_visible_history on public.report_history
for select to authenticated
using (exists (select 1 from public.visible_reports r where r.id = report_id));
revoke select (id, report_id, status, actor, note, created_at)
on public.report_history from public, anon;

drop function public.reserve_report(uuid,text,text,text,text,double precision,double precision);
drop function private.reserve_report(uuid,text,text,text,text,double precision,double precision);
create function private.reserve_report(
  p_id uuid, p_category text, p_title text, p_description text,
  p_neighborhood text, p_latitude double precision, p_longitude double precision,
  p_anonymous boolean
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.reports;
begin
  if auth.uid() is null then
    raise exception 'Autenticação necessária' using errcode = '42501';
  end if;
  insert into public.reports(id, owner_id, category, title, description, neighborhood,
    latitude, longitude, anonymous)
  values(p_id, auth.uid(), p_category, p_title, p_description, p_neighborhood,
    p_latitude, p_longitude, coalesce(p_anonymous, true))
  on conflict(id) do nothing;

  select * into r from public.reports where id = p_id for update;
  if r.owner_id <> auth.uid() then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;
  if not r.submitted then
    update public.reports set category = p_category, title = p_title,
      description = p_description, neighborhood = p_neighborhood, latitude = p_latitude,
      longitude = p_longitude, anonymous = coalesce(p_anonymous, true), updated_at = now()
    where id = p_id returning * into r;
  end if;
  return to_jsonb(r);
end;
$$;
create function public.reserve_report(
  p_id uuid, p_category text, p_title text, p_description text,
  p_neighborhood text, p_latitude double precision, p_longitude double precision,
  p_anonymous boolean default true
)
returns jsonb language sql security invoker set search_path = '' as $$
  select private.reserve_report(p_id, p_category, p_title, p_description,
    p_neighborhood, p_latitude, p_longitude, p_anonymous);
$$;

create or replace function private.finalize_report(p_id uuid, p_photo_path text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.reports;
begin
  if auth.uid() is null then
    raise exception 'Autenticação necessária' using errcode = '42501';
  end if;
  select * into r from public.reports where id = p_id for update;
  if not found or r.owner_id <> auth.uid() then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;
  if r.submitted then return to_jsonb(r); end if;
  if p_photo_path is not null then
    if p_photo_path <> 'report/' || p_id::text || '/photo' then
      raise exception 'Caminho de foto inválido';
    end if;
    if not exists (
      select 1 from storage.objects where bucket_id = 'report-photos' and name = p_photo_path
    ) then
      raise exception 'Foto ainda não foi enviada';
    end if;
  end if;
  update public.reports set submitted = true, photo_path = p_photo_path,
    moderation = case when p_photo_path is null then 'Pendente' else 'Publicada' end,
    updated_at = now(), created_at = now()
  where id = p_id returning * into r;
  insert into public.report_history(report_id, status, actor, actor_id, note)
  values(p_id, 'Registrado', 'Cidadão', auth.uid(),
    case when p_photo_path is null then 'Relato recebido. Aguardando triagem da equipe.'
      else 'Relato publicado com foto. Verificação pendente.' end);
  return to_jsonb(r);
end;
$$;

drop function public.moderate_report(uuid,text,text,text,text,text);
drop function private.moderate_report(uuid,text,text,text,text,text);
create function private.moderate_report(
  p_id uuid, p_status text, p_moderation text, p_note text,
  p_rejection_reason text, p_internal_note text, p_verified boolean
)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.reports;
begin
  if not private.is_admin() then
    raise exception 'Apenas a equipe pode moderar' using errcode = '42501';
  end if;
  select * into r from public.reports where id = p_id and submitted for update;
  if not found then raise exception 'Relato não encontrado'; end if;
  if p_moderation = 'Recusada' and nullif(trim(p_rejection_reason), '') is null then
    raise exception 'Informe o motivo da recusa';
  end if;
  update public.reports set status = p_status, moderation = p_moderation,
    verified = coalesce(p_verified, r.verified), updated_at = now() where id = p_id;
  insert into public.report_history(report_id, status, actor, actor_id, note)
  values(p_id, p_status, 'Equipe do projeto', auth.uid(),
    coalesce(nullif(trim(p_note), ''), case
      when p_verified is not null and p_verified <> r.verified
        then case when p_verified then 'Ocorrência verificada pela equipe.'
          else 'Verificação removida pela equipe.' end
      else 'Moderação: ' || p_moderation end));
  insert into public.report_private(report_id, rejection_reason)
  values(p_id, case when p_moderation = 'Recusada' then p_rejection_reason end)
  on conflict(report_id) do update set rejection_reason = excluded.rejection_reason;
  insert into public.internal_notes(report_id, note, updated_by)
  values(p_id, p_internal_note, auth.uid())
  on conflict(report_id) do update set note = excluded.note,
    updated_by = excluded.updated_by, updated_at = now();
end;
$$;
create function public.moderate_report(
  p_id uuid, p_status text, p_moderation text, p_note text,
  p_rejection_reason text, p_internal_note text, p_verified boolean default null
)
returns void language sql security invoker set search_path = '' as $$
  select private.moderate_report(p_id, p_status, p_moderation, p_note,
    p_rejection_reason, p_internal_note, p_verified);
$$;

revoke all on function
  private.reserve_report(uuid,text,text,text,text,double precision,double precision,boolean),
  public.reserve_report(uuid,text,text,text,text,double precision,double precision,boolean),
  private.moderate_report(uuid,text,text,text,text,text,boolean),
  public.moderate_report(uuid,text,text,text,text,text,boolean)
from public, anon;
grant execute on function
  private.reserve_report(uuid,text,text,text,text,double precision,double precision,boolean),
  public.reserve_report(uuid,text,text,text,text,double precision,double precision,boolean),
  private.moderate_report(uuid,text,text,text,text,text,boolean),
  public.moderate_report(uuid,text,text,text,text,text,boolean)
to authenticated;

drop policy read_report_photo on storage.objects;
drop policy upload_own_draft on storage.objects;
drop policy replace_own_draft on storage.objects;
drop policy delete_own_draft_photo on storage.objects;
create index reports_photo_path on public.reports(photo_path) where photo_path is not null;

create function private.owns_draft_photo(path text)
returns boolean language sql stable security invoker set search_path = '' as $$
  select exists (
    select 1 from public.reports r
    where r.id::text = split_part(path, '/', 2)
      and r.owner_id = (select auth.uid()) and not r.submitted
      and path in ('report/' || r.id::text || '/photo', r.owner_id::text || '/' || r.id::text || '/photo')
  );
$$;
revoke all on function private.owns_draft_photo(text) from public, anon;
grant execute on function private.owns_draft_photo(text) to authenticated;

create policy read_report_photo on storage.objects for select to authenticated
using (bucket_id = 'report-photos' and (
  exists (select 1 from public.visible_reports r where r.photo_path = name)
  or private.owns_draft_photo(name)
));
create policy upload_own_draft on storage.objects for insert to authenticated
with check (bucket_id = 'report-photos' and split_part(name, '/', 1) = 'report'
  and private.owns_draft_photo(name));
create policy replace_own_draft on storage.objects for update to authenticated
using (bucket_id = 'report-photos' and private.owns_draft_photo(name))
with check (bucket_id = 'report-photos' and split_part(name, '/', 1) = 'report'
  and private.owns_draft_photo(name));
create policy delete_own_draft_photo on storage.objects for delete to authenticated
using (bucket_id = 'report-photos' and private.owns_draft_photo(name));
