-- Prepares a plain, empty PostgreSQL to receive a draw-as-code backup (restore tests and
-- emergencies without Supabase). A real Supabase project already has all of this.
do $$
declare r text;
begin
  foreach r in array array['anon', 'authenticated', 'service_role', 'authenticator', 'supabase_admin',
    'supabase_auth_admin', 'supabase_storage_admin', 'dashboard_user', 'pgbouncer', 'supabase_read_only_user'] loop
    if not exists (select 1 from pg_roles where rolname = r) then execute format('create role %I nologin noinherit', r); end if;
  end loop;
end $$;
alter role service_role bypassrls;

create schema if not exists auth;
create schema if not exists extensions;
grant usage on schema auth, public to anon, authenticated, service_role;

create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(nullif(current_setting('request.jwt.claims', true), '')::json ->> 'sub', '')::uuid
$$;
create or replace function auth.role() returns text language sql stable as $$
  select nullif(current_setting('request.jwt.claims', true), '')::json ->> 'role'
$$;
grant execute on function auth.uid(), auth.role() to anon, authenticated, service_role;
