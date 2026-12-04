alter table public.profiles drop constraint profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('citizen', 'admin', 'reviewer'));

-- Access starts with the verified owner. The owner can reassign team roles in the app.
update public.profiles set role = 'citizen' where role = 'admin';

create function private.is_owner()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.users
    where id = (select auth.uid())
      and email_confirmed_at is not null
      and lower(email) = 'matheus.n.souza10@aluno.br'
  );
$$;

create or replace function private.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_owner() or exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

create function private.can_review()
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_admin() or exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'reviewer'
  );
$$;

revoke all on function private.is_owner(), private.can_review() from public, anon;
grant execute on function private.is_owner(), private.can_review() to authenticated;

create function public.is_team_owner()
returns boolean language sql stable security invoker set search_path = '' as $$
  select private.is_owner();
$$;
revoke all on function public.is_team_owner() from public, anon;
grant execute on function public.is_team_owner() to authenticated;

alter table public.reports
  add column field_confirmation boolean;

-- Legacy photos include user IDs in the object path.
create or replace view public.visible_reports with (security_barrier = true) as
select r.id, r.protocol, r.category, r.title, r.description, r.neighborhood,
  r.latitude, r.longitude, r.status, r.moderation, r.anonymous, r.verified,
  case when r.photo_path = 'report/' || r.id::text || '/photo'
    or r.owner_id = (select auth.uid()) or (select private.is_admin())
    then r.photo_path end as photo_path,
  r.illustrative, r.created_at, r.updated_at,
  case when r.owner_id = (select auth.uid()) or (select private.is_admin())
    then r.owner_id end as owner_id,
  case when (r.anonymous is false and r.moderation = 'Publicada')
    or (select private.is_admin()) then p.name end as author_name,
  r.field_confirmation
from public.reports r
join public.profiles p on p.id = r.owner_id
where (select auth.uid()) is not null and r.submitted and (
  r.moderation = 'Publicada'
  or r.owner_id = (select auth.uid())
  or (select private.can_review())
);

create view public.map_reports with (security_barrier = true) as
select id, protocol, category, title, neighborhood, latitude, longitude, status,
  moderation, verified, field_confirmation, illustrative, created_at,
  case when photo_path = 'report/' || id::text || '/photo' then photo_path end as photo_path
from public.reports
where submitted and moderation = 'Publicada';

revoke all on public.map_reports from public, anon, authenticated;
grant select on public.map_reports to anon, authenticated;

create policy read_guest_map_photo on storage.objects for select to anon
using (bucket_id = 'report-photos' and exists (
  select 1 from public.map_reports r where r.photo_path = name
));

create function private.team_members()
returns table (id uuid, name text, email text, role text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_owner() then
    raise exception 'Apenas o proprietário pode gerenciar acessos.' using errcode = '42501';
  end if;
  return query
  select p.id, p.name, u.email::text, p.role
  from public.profiles p join auth.users u on u.id = p.id
  where p.role in ('admin', 'reviewer') and p.id <> (select auth.uid())
  order by p.name, p.id;
end;
$$;

create function private.set_team_role(p_email text, p_role text)
returns void language plpgsql security definer set search_path = '' as $$
declare member_id uuid;
begin
  if not private.is_owner() then
    raise exception 'Apenas o proprietário pode gerenciar acessos.' using errcode = '42501';
  end if;
  if p_role is null or p_role not in ('admin', 'reviewer', 'citizen') then
    raise exception 'Permissão inválida.';
  end if;

  select u.id into member_id from auth.users u
  join public.profiles p on p.id = u.id
  where lower(u.email) = lower(btrim(p_email)) and u.email_confirmed_at is not null
    and u.id <> (select auth.uid());

  if member_id is null then
    raise exception 'Informe o e-mail de outra conta com cadastro confirmado.';
  end if;
  update public.profiles set role = p_role where id = member_id;
end;
$$;

create function private.review_report(p_id uuid, p_exists boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare current_report public.reports;
begin
  if not private.can_review() then
    raise exception 'Apenas a equipe pode revisar ocorrências.' using errcode = '42501';
  end if;
  if p_exists is null then raise exception 'Selecione o resultado da revisão.'; end if;

  select * into current_report from public.reports where id = p_id and submitted for update;
  if not found then raise exception 'Ocorrência não encontrada.'; end if;
  if current_report.field_confirmation is not distinct from p_exists then return; end if;

  update public.reports set field_confirmation = p_exists, updated_at = now() where id = p_id;
  insert into public.report_history(report_id, status, actor, actor_id, note)
  values (p_id, current_report.status, 'Equipe do projeto', auth.uid(),
    case when p_exists then 'A equipe confirmou que a ocorrência existe.'
      else 'A equipe constatou que a ocorrência não existe.' end);
end;
$$;

create function public.team_members()
returns table (id uuid, name text, email text, role text)
language sql stable security invoker set search_path = '' as $$
  select * from private.team_members();
$$;

create function public.set_team_role(p_email text, p_role text)
returns void language sql security invoker set search_path = '' as $$
  select private.set_team_role(p_email, p_role);
$$;

create function public.review_report(p_id uuid, p_exists boolean)
returns void language sql security invoker set search_path = '' as $$
  select private.review_report(p_id, p_exists);
$$;

revoke all on function private.team_members(), public.team_members(),
  private.set_team_role(text,text), public.set_team_role(text,text),
  private.review_report(uuid,boolean), public.review_report(uuid,boolean)
from public, anon;
grant execute on function private.team_members(), public.team_members(),
  private.set_team_role(text,text), public.set_team_role(text,text),
  private.review_report(uuid,boolean), public.review_report(uuid,boolean)
to authenticated;

create function private.has_confirmed_account()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.users
    where id = (select auth.uid()) and email is not null and email_confirmed_at is not null
  );
$$;
revoke all on function private.has_confirmed_account() from public, anon;
grant execute on function private.has_confirmed_account() to authenticated;

create or replace function private.reserve_report(
  p_id uuid, p_category text, p_title text, p_description text,
  p_neighborhood text, p_latitude double precision, p_longitude double precision,
  p_anonymous boolean
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.reports;
begin
  if not private.has_confirmed_account() then
    raise exception 'Confirme o cadastro para registrar uma ocorrência.' using errcode = '42501';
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
