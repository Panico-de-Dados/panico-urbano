-- Pânico Urbano: initial schema. Frontend never receives privileged credentials.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;
create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 name text not null check (char_length(name) between 1 and 80),
 role text not null default 'citizen' check(role in ('citizen','admin')),
 created_at timestamptz not null default now()
);
create table public.categories (
 name text primary key check(char_length(name) between 1 and 80)
);
insert into public.categories(name) values ('Buraco na via'),('Iluminação pública'),('Descarte irregular'),('Vazamento'),('Outros');
create sequence private.protocol_sequence;
create table public.reports (
 id uuid primary key,
 protocol text not null unique default ('PU-'||extract(year from now())::text||'-'||lpad(nextval('private.protocol_sequence')::text,7,'0')),
 owner_id uuid not null references public.profiles(id),
 category text not null references public.categories(name),
 title text not null check(char_length(trim(title)) between 5 and 120),
 description text not null check(char_length(trim(description)) between 15 and 3000),
 neighborhood text not null check(char_length(trim(neighborhood)) between 1 and 160),
 latitude double precision not null check(latitude between -90 and 90),
 longitude double precision not null check(longitude between -180 and 180),
 moderation text not null default 'Pendente' check(moderation in ('Pendente','Publicada','Recusada')),
 status text not null default 'Registrado' check(status in ('Registrado','Em análise','Em andamento','Resolvido')),
 submitted boolean not null default false,
 photo_path text,
 illustrative boolean not null default false,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 constraint photo_owner_path check(photo_path is null or photo_path=owner_id::text||'/'||id::text||'/photo')
);
create table public.report_history (
 id uuid primary key default gen_random_uuid(),
 report_id uuid not null references public.reports(id) on delete cascade,
 status text not null check(status in ('Registrado','Em análise','Em andamento','Resolvido')),
 actor text not null,
 actor_id uuid not null references public.profiles(id),
 note text check(char_length(note)<=2000),
 created_at timestamptz not null default now()
);
create table public.report_private (
 report_id uuid primary key references public.reports(id) on delete cascade,
 rejection_reason text check(char_length(rejection_reason)<=2000)
);
create table public.internal_notes (
 report_id uuid primary key references public.reports(id) on delete cascade,
 note text check(char_length(note)<=2000),
 updated_by uuid not null references public.profiles(id),
 updated_at timestamptz not null default now()
);
create index reports_owner on public.reports(owner_id);
create index reports_public_recent on public.reports(created_at desc) where submitted and moderation='Publicada';
create index reports_triage on public.reports(moderation,created_at desc) where submitted;
create index reports_category on public.reports(category);
create index reports_status on public.reports(status);
create index history_report_date on public.report_history(report_id,created_at);
create index history_actor on public.report_history(actor_id);
create index notes_updated_by on public.internal_notes(updated_by);
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.reports enable row level security;
alter table public.report_history enable row level security;
alter table public.report_private enable row level security;
alter table public.internal_notes enable row level security;

create function private.is_admin() returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(select 1 from public.profiles where id=auth.uid() and role='admin');
$$;
revoke all on function private.is_admin() from public;
grant execute on function private.is_admin() to anon, authenticated;
create function private.handle_new_user() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.profiles(id,name,role) values(new.id,left(coalesce(nullif(trim(new.raw_user_meta_data->>'name'),''),'Cidadão'),80),'citizen');
 return new;
end;
$$;
revoke all on function private.handle_new_user() from public,anon,authenticated;
create trigger on_auth_user_created after insert on auth.users for each row execute function private.handle_new_user();

revoke all on public.profiles,public.categories,public.reports,public.report_history,public.report_private,public.internal_notes from anon,authenticated;
grant select on public.categories,public.reports to anon,authenticated;
grant select(id,report_id,status,actor,note,created_at) on public.report_history to anon,authenticated;
grant select on public.profiles,public.report_private,public.internal_notes to authenticated;
create policy own_profile on public.profiles for select to authenticated using(id=(select auth.uid()) or (select private.is_admin()));
create policy read_categories on public.categories for select to anon,authenticated using(true);
create policy read_reports on public.reports for select to anon,authenticated using((submitted and moderation='Publicada') or owner_id=(select auth.uid()) or (select private.is_admin()));
create policy read_history on public.report_history for select to anon,authenticated using(exists(select 1 from public.reports r where r.id=report_id and r.submitted));
create policy own_rejection on public.report_private for select to authenticated using((select private.is_admin()) or exists(select 1 from public.reports r where r.id=report_id and r.owner_id=(select auth.uid())));
create policy team_notes on public.internal_notes for select to authenticated using((select private.is_admin()));

create function private.reserve_report(p_id uuid,p_category text,p_title text,p_description text,p_neighborhood text,p_latitude double precision,p_longitude double precision)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.reports;
begin
 if auth.uid() is null then raise exception 'Autenticação necessária' using errcode='42501'; end if;
 insert into public.reports(id,owner_id,category,title,description,neighborhood,latitude,longitude)
 values(p_id,auth.uid(),p_category,p_title,p_description,p_neighborhood,p_latitude,p_longitude) on conflict(id) do nothing;
 select * into r from public.reports where id=p_id for update;
 if r.owner_id<>auth.uid() then raise exception 'Acesso negado' using errcode='42501'; end if;
 if not r.submitted then
 update public.reports set category=p_category,title=p_title,description=p_description,neighborhood=p_neighborhood,latitude=p_latitude,longitude=p_longitude,updated_at=now() where id=p_id returning * into r;
 end if;
 return to_jsonb(r);
end;
$$;
create function public.reserve_report(p_id uuid,p_category text,p_title text,p_description text,p_neighborhood text,p_latitude double precision,p_longitude double precision)
returns jsonb language sql security invoker set search_path='' as $$ select private.reserve_report(p_id,p_category,p_title,p_description,p_neighborhood,p_latitude,p_longitude); $$;

create function private.finalize_report(p_id uuid,p_photo_path text) returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.reports;
begin
 if auth.uid() is null then raise exception 'Autenticação necessária' using errcode='42501'; end if;
 select * into r from public.reports where id=p_id for update;
 if not found or r.owner_id<>auth.uid() then raise exception 'Acesso negado' using errcode='42501'; end if;
 if r.submitted then return to_jsonb(r); end if;
 if p_photo_path is not null then
 if p_photo_path<>auth.uid()::text||'/'||p_id::text||'/photo' then raise exception 'Caminho de foto inválido'; end if;
 if not exists(select 1 from storage.objects where bucket_id='report-photos' and name=p_photo_path) then raise exception 'Foto ainda não foi enviada'; end if;
 end if;
 update public.reports set submitted=true,photo_path=p_photo_path,updated_at=now(),created_at=now() where id=p_id returning * into r;
 insert into public.report_history(report_id,status,actor,actor_id,note) values(p_id,'Registrado','Cidadão',auth.uid(),'Relato recebido. Aguardando triagem da equipe.');
 return to_jsonb(r);
end;
$$;
create function public.finalize_report(p_id uuid,p_photo_path text) returns jsonb language sql security invoker set search_path='' as $$ select private.finalize_report(p_id,p_photo_path); $$;

create function private.moderate_report(p_id uuid,p_status text,p_moderation text,p_note text,p_rejection_reason text,p_internal_note text)
returns void language plpgsql security definer set search_path='' as $$
declare r public.reports;
begin
 if auth.uid() is null or not private.is_admin() then raise exception 'Apenas a equipe pode moderar' using errcode='42501'; end if;
 select * into r from public.reports where id=p_id and submitted for update;
 if not found then raise exception 'Relato não encontrado'; end if;
 if p_moderation='Recusada' and nullif(trim(p_rejection_reason),'') is null then raise exception 'Informe o motivo da recusa'; end if;
 update public.reports set status=p_status,moderation=p_moderation,updated_at=now() where id=p_id;
 insert into public.report_history(report_id,status,actor,actor_id,note) values(p_id,p_status,'Equipe do projeto',auth.uid(),coalesce(nullif(trim(p_note),''),'Moderação: '||p_moderation));
 insert into public.report_private(report_id,rejection_reason) values(p_id,case when p_moderation='Recusada' then p_rejection_reason else null end)
 on conflict(report_id) do update set rejection_reason=excluded.rejection_reason;
 insert into public.internal_notes(report_id,note,updated_by) values(p_id,p_internal_note,auth.uid())
 on conflict(report_id) do update set note=excluded.note,updated_by=excluded.updated_by,updated_at=now();
end;
$$;
create function public.moderate_report(p_id uuid,p_status text,p_moderation text,p_note text,p_rejection_reason text,p_internal_note text)
returns void language sql security invoker set search_path='' as $$ select private.moderate_report(p_id,p_status,p_moderation,p_note,p_rejection_reason,p_internal_note); $$;
revoke all on function private.reserve_report(uuid,text,text,text,text,double precision,double precision),public.reserve_report(uuid,text,text,text,text,double precision,double precision),private.finalize_report(uuid,text),public.finalize_report(uuid,text),private.moderate_report(uuid,text,text,text,text,text),public.moderate_report(uuid,text,text,text,text,text) from public,anon;
grant execute on function private.reserve_report(uuid,text,text,text,text,double precision,double precision),public.reserve_report(uuid,text,text,text,text,double precision,double precision),private.finalize_report(uuid,text),public.finalize_report(uuid,text),private.moderate_report(uuid,text,text,text,text,text),public.moderate_report(uuid,text,text,text,text,text) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('report-photos','report-photos',false,5242880,array['image/jpeg','image/png','image/webp']);
create policy read_report_photo on storage.objects for select to anon,authenticated using(bucket_id='report-photos' and exists(select 1 from public.reports r where name=r.owner_id::text||'/'||r.id::text||'/photo' and ((r.submitted and r.moderation='Publicada' and r.photo_path=name) or r.owner_id=(select auth.uid()) or (select private.is_admin()))));
create policy upload_own_draft on storage.objects for insert to authenticated with check(bucket_id='report-photos' and exists(select 1 from public.reports r where name=r.owner_id::text||'/'||r.id::text||'/photo' and r.owner_id=(select auth.uid()) and not r.submitted));
create policy replace_own_draft on storage.objects for update to authenticated using(bucket_id='report-photos' and exists(select 1 from public.reports r where name=r.owner_id::text||'/'||r.id::text||'/photo' and r.owner_id=(select auth.uid()) and not r.submitted)) with check(bucket_id='report-photos' and exists(select 1 from public.reports r where name=r.owner_id::text||'/'||r.id::text||'/photo' and r.owner_id=(select auth.uid()) and not r.submitted));
create policy delete_own_draft_photo on storage.objects for delete to authenticated using(bucket_id='report-photos' and exists(select 1 from public.reports r where name=r.owner_id::text||'/'||r.id::text||'/photo' and r.owner_id=(select auth.uid()) and not r.submitted));

