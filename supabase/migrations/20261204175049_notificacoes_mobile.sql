create table public.mobile_push_devices (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  token text not null check (length(token) between 1 and 4096),
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  radius_km integer not null check (radius_km in (1, 3, 5, 10))
);

alter table public.mobile_push_devices enable row level security;
revoke all on public.mobile_push_devices from anon, authenticated;
grant select, insert, update, delete on public.mobile_push_devices to authenticated;
grant select, delete on public.mobile_push_devices to service_role;
create policy "Gerenciar próprios dispositivos"
  on public.mobile_push_devices to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create table private.mobile_push_queue (
  id bigint generated always as identity primary key,
  device_id uuid not null references public.mobile_push_devices(id) on delete cascade,
  report_id uuid not null references public.reports(id) on delete cascade,
  status text not null,
  attempts integer not null default 0,
  available_at timestamptz not null default now()
);
create index mobile_push_devices_user on public.mobile_push_devices(user_id);
create index mobile_push_queue_device on private.mobile_push_queue(device_id);
create index mobile_push_queue_report on private.mobile_push_queue(report_id);
create index mobile_push_queue_ready on private.mobile_push_queue(available_at, id);

create function private.enqueue_mobile_push() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.submitted and new.moderation = 'Publicada' and old.status is distinct from new.status then
    insert into private.mobile_push_queue(device_id, report_id, status)
    select d.id, new.id, new.status
    from public.mobile_push_devices d
    where 6371 * 2 * asin(sqrt(least(1.0,
      power(sin(radians(new.latitude - d.latitude) / 2), 2) +
      cos(radians(d.latitude)) * cos(radians(new.latitude)) *
      power(sin(radians(new.longitude - d.longitude) / 2), 2)
    ))) <= d.radius_km;
  end if;
  return new;
end;
$$;
revoke all on function private.enqueue_mobile_push() from public, anon, authenticated;
create trigger enqueue_mobile_push after update of status on public.reports
  for each row execute function private.enqueue_mobile_push();

create function public.claim_mobile_push()
returns table (id bigint, device_id uuid, report_id uuid, status text, token text)
language plpgsql security definer set search_path = '' as $$
begin
  delete from private.mobile_push_queue q
  where q.available_at <= now() and (
    q.attempts >= 5 or not exists (
      select 1 from public.reports r
      where r.id = q.report_id and r.submitted and r.moderation = 'Publicada'
    )
  );
  return query
    with claimed as (
      select q.id from private.mobile_push_queue q where q.available_at <= now()
      order by q.id limit 40 for update skip locked
    ), leased as (
      update private.mobile_push_queue q set attempts = q.attempts + 1,
        available_at = now() + interval '5 minutes'
      from claimed where q.id = claimed.id returning q.*
    )
    select q.id, q.device_id, q.report_id, q.status, d.token
    from leased q join public.mobile_push_devices d on d.id = q.device_id;
end;
$$;

create function public.finish_mobile_push(p_id bigint) returns void
language sql security definer set search_path = '' as $$
  delete from private.mobile_push_queue where id = p_id;
$$;
revoke all on function public.claim_mobile_push(), public.finish_mobile_push(bigint) from public, anon, authenticated;
grant execute on function public.claim_mobile_push(), public.finish_mobile_push(bigint) to service_role;
