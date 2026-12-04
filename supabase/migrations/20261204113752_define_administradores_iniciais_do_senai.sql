create or replace function private.is_owner()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.users
    where id = (select auth.uid())
      and email_confirmed_at is not null
      and lower(email) = 'rafael.e.freitas@aluno.senai.br'
  );
$$;

-- Consume the initial grant once so a later revocation stays in effect.
create table private.initial_team_admins (
  email text primary key
);
revoke all on private.initial_team_admins from public, anon, authenticated;
insert into private.initial_team_admins (email)
values ('matheus.n.souza10@aluno.senai.br');

create function private.activate_initial_team_admin(p_id uuid, p_email text)
returns void language sql security invoker set search_path = '' as $$
  with initial_grant as (
    delete from private.initial_team_admins
    where email = lower(p_email)
      and exists (select 1 from public.profiles where id = p_id)
    returning email
  )
  update public.profiles
  set role = 'admin'
  where id = p_id and exists (select 1 from initial_grant);
$$;

revoke all on function private.activate_initial_team_admin(uuid, text)
from public, anon, authenticated;

create function private.handle_confirmed_initial_team_admin()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.activate_initial_team_admin(new.id, new.email);
  return new;
end;
$$;
revoke all on function private.handle_confirmed_initial_team_admin()
from public, anon, authenticated;

-- On INSERT, this runs after on_auth_user_created creates the profile.
create trigger on_verified_initial_team_admin
after insert or update of email, email_confirmed_at on auth.users
for each row when (new.email_confirmed_at is not null)
execute function private.handle_confirmed_initial_team_admin();

select private.activate_initial_team_admin(u.id, u.email)
from auth.users u
where lower(u.email) = 'matheus.n.souza10@aluno.senai.br'
  and u.email_confirmed_at is not null;
