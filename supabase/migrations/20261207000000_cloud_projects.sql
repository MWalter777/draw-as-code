-- DrawAsCode cloud storage: profiles, projects, collaborators, invitations, diagrams and
-- terms acceptance. Every limit lives here, so it holds for any client (the Next.js API, a
-- future mobile app talking to Supabase directly, or the SQL editor):
--
--   * 3 projects per account, the automatic "Default" project included
--   * 5 diagrams in the Default project, 3 in every other project (per project)
--   * 2 MiB per diagram, measured on the stored JSON text
--   * 3 collaborators per project (members + pending invitations)
--
-- Visibility belongs to the project; diagrams inherit it. Row Level Security decides who
-- can read and write; triggers enforce the quotas under a lock so concurrent requests
-- cannot go past them.
--
-- Error codes raised for the API (SQLSTATE, message):
--   DQ001 project_limit      DQ002 diagram_limit     DQ003 collaborator_limit
--   DQ004 default_project    DQ005 immutable_field   DQ006 invitation_invalid
--   DQ007 id_taken           23514 diagram_max_size (check constraint)

-- ---------------------------------------------------------------- tables

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  first_name text check (char_length(first_name) <= 100),
  last_name text check (char_length(last_name) <= 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  visibility text not null default 'private' check (visibility in ('public', 'private')),
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- The Default project is public; diagrams moved into it become public.
  constraint default_project_is_public check (not is_default or visibility = 'public')
);
create unique index projects_one_default_per_owner on public.projects (owner_id) where is_default;
create index projects_owner_idx on public.projects (owner_id, created_at);

create table public.project_members (
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('viewer', 'editor')),
  created_at timestamptz not null default now(),
  primary key (project_id, user_id)
);
create index project_members_user_idx on public.project_members (user_id);

create table public.project_invitations (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  email text not null check (email = lower(btrim(email)) and char_length(email) between 3 and 320 and position('@' in email) > 1),
  role text not null check (role in ('viewer', 'editor')),
  -- SHA-256 (hex) of the secret in the invitation link. The secret itself is never stored.
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  invited_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days',
  accepted_at timestamptz,
  accepted_by uuid references auth.users (id) on delete set null,
  revoked_at timestamptz
);
create unique index project_invitations_one_pending on public.project_invitations (project_id, email)
  where accepted_at is null and revoked_at is null;

create table public.diagrams (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  -- `json` keeps the exact text the server wrote, so the size check measures what was sent.
  content json not null,
  size_bytes integer generated always as (octet_length(content::text)) stored,
  -- Optimistic concurrency: bumped by the trigger on every update.
  version integer not null default 1 check (version >= 1),
  -- The last write's client mutation id, so a retried save is recognised instead of conflicting.
  last_mutation_id uuid,
  -- The browser-local id of a migrated guest diagram, so migration can be safely re-run.
  source_local_id text check (char_length(source_local_id) between 1 and 64),
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint diagram_max_size check (octet_length(content::text) <= 2097152),
  constraint diagram_content_is_object check (json_typeof(content) = 'object')
);
create index diagrams_project_idx on public.diagrams (project_id, updated_at desc);
create unique index diagrams_migrated_once on public.diagrams (created_by, source_local_id) where source_local_id is not null;

create table public.terms_acceptances (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  terms_version text not null check (char_length(terms_version) between 1 and 40),
  accepted_at timestamptz not null default now(),
  unique (user_id, terms_version)
);

-- ---------------------------------------------------------------- helpers used by policies
-- SECURITY DEFINER so policies on one table can look at another without recursing through
-- that table's policies. They only ever answer for the calling user (auth.uid()).

create function public.is_project_owner(p_project uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.projects p where p.id = p_project and p.owner_id = auth.uid());
$$;

create function public.project_role(p_project uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when p.owner_id = auth.uid() then 'owner'
    else (select m.role from public.project_members m where m.project_id = p.id and m.user_id = auth.uid())
  end
  from public.projects p where p.id = p_project;
$$;

create function public.can_read_project(p_project uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.projects p
    where p.id = p_project
      and (p.visibility = 'public'
           or p.owner_id = auth.uid()
           or exists (select 1 from public.project_members m where m.project_id = p.id and m.user_id = auth.uid()))
  );
$$;

create function public.can_edit_project(p_project uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.project_role(p_project) in ('owner', 'editor'), false);
$$;

create function public.diagram_limit(p_is_default boolean) returns integer
language sql immutable set search_path = '' as $$ select case when p_is_default then 5 else 3 end $$;

-- ---------------------------------------------------------------- new accounts

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  full_name text := coalesce(meta ->> 'full_name', meta ->> 'name', '');
  first text := nullif(btrim(coalesce(meta ->> 'given_name', split_part(full_name, ' ', 1))), '');
  last text := nullif(btrim(coalesce(meta ->> 'family_name', nullif(substr(full_name, char_length(split_part(full_name, ' ', 1)) + 2), ''))), '');
begin
  insert into public.profiles (id, first_name, last_name)
  values (new.id, left(first, 100), left(last, 100))
  on conflict (id) do nothing;
  insert into public.projects (owner_id, name, visibility, is_default)
  values (new.id, 'Default', 'public', true)
  on conflict do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------- quota and integrity triggers

create function public.projects_before_write() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    -- One lock per owner: concurrent inserts for the same account run one after another,
    -- and each sees the rows the previous one committed.
    perform pg_advisory_xact_lock(hashtextextended('dac:projects:' || new.owner_id::text, 0));
    if (select count(*) from public.projects where owner_id = new.owner_id) >= 3 then
      raise exception 'project_limit' using errcode = 'DQ001', hint = 'An account can have up to 3 projects, Default included.';
    end if;
    new.created_at := now();
  else
    if new.owner_id is distinct from old.owner_id or new.is_default is distinct from old.is_default then
      raise exception 'immutable_field' using errcode = 'DQ005', hint = 'Project ownership and the Default flag cannot change.';
    end if;
    if old.is_default and new.visibility <> 'public' then
      raise exception 'default_project' using errcode = 'DQ004', hint = 'The Default project is always public.';
    end if;
    new.created_at := old.created_at;
  end if;
  new.name := btrim(new.name);
  new.updated_at := now();
  return new;
end;
$$;

create trigger projects_before_write
  before insert or update on public.projects
  for each row execute function public.projects_before_write();

create function public.diagrams_before_write() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  proj_default boolean;
  used integer;
begin
  if tg_op = 'INSERT' or new.project_id is distinct from old.project_id then
    -- Lock the target project row: concurrent inserts into one project queue up here.
    select p.is_default into proj_default from public.projects p where p.id = new.project_id for update;
    if not found then
      raise exception 'project_not_found' using errcode = '23503';
    end if;
    select count(*) into used from public.diagrams d where d.project_id = new.project_id and d.id <> new.id;
    if used >= public.diagram_limit(proj_default) then
      raise exception 'diagram_limit' using errcode = 'DQ002',
        hint = format('This project can hold %s diagrams.', public.diagram_limit(proj_default));
    end if;
  end if;
  if tg_op = 'INSERT' then
    new.version := 1;
    new.created_by := coalesce(auth.uid(), new.created_by);
    new.created_at := now();
  else
    -- created_by only changes to NULL, when that account is deleted (ON DELETE SET NULL).
    if new.source_local_id is distinct from old.source_local_id
       or (new.created_by is distinct from old.created_by and new.created_by is not null) then
      raise exception 'immutable_field' using errcode = 'DQ005';
    end if;
    new.version := old.version + 1;
    new.created_at := old.created_at;
  end if;
  new.updated_by := coalesce(auth.uid(), new.updated_by);
  new.updated_at := now();
  return new;
end;
$$;

create trigger diagrams_before_write
  before insert or update on public.diagrams
  for each row execute function public.diagrams_before_write();

-- Members and pending invitations share the 3-collaborator budget of a project.
create function public.collaborators_before_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  owner uuid;
  used integer;
  invite_email text;
begin
  select p.owner_id into owner from public.projects p where p.id = new.project_id for update;
  if not found then
    raise exception 'project_not_found' using errcode = '23503';
  end if;
  if tg_table_name = 'project_members' then
    if new.user_id = owner then
      raise exception 'owner_is_not_a_member' using errcode = 'DQ006';
    end if;
    new.created_at := now();
  else
    -- Expired pending invitations no longer hold a seat or block a new invitation.
    update public.project_invitations set revoked_at = now()
      where project_id = new.project_id and email = new.email
        and accepted_at is null and revoked_at is null and expires_at <= now();
    select u.email into invite_email from auth.users u where u.id = owner;
    if lower(invite_email) = new.email then
      raise exception 'owner_is_not_a_member' using errcode = 'DQ006';
    end if;
    new.created_at := now();
    new.accepted_at := null;
    new.accepted_by := null;
    new.revoked_at := null;
  end if;
  select (select count(*) from public.project_members m where m.project_id = new.project_id)
       + (select count(*) from public.project_invitations i
           where i.project_id = new.project_id and i.accepted_at is null and i.revoked_at is null and i.expires_at > now())
    into used;
  if used >= 3 then
    raise exception 'collaborator_limit' using errcode = 'DQ003', hint = 'A project can have up to 3 collaborators.';
  end if;
  return new;
end;
$$;

create trigger project_members_before_insert
  before insert on public.project_members
  for each row execute function public.collaborators_before_insert();

create trigger project_invitations_before_insert
  before insert on public.project_invitations
  for each row execute function public.collaborators_before_insert();

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------- RPCs

-- Creates a diagram, or returns the one an earlier attempt of the same request created
-- (same id, or the same migrated local diagram). Runs as the caller: RLS still applies.
create function public.create_diagram(
  p_id uuid, p_project uuid, p_name text, p_content json, p_source_local_id text default null
) returns table (id uuid, project_id uuid, version integer, created boolean, updated_at timestamptz)
language plpgsql security invoker set search_path = '' as $$
declare
  existing public.diagrams%rowtype;
begin
  if p_source_local_id is not null then
    select d.* into existing from public.diagrams d where d.created_by = auth.uid() and d.source_local_id = p_source_local_id;
    if found then
      return query select existing.id, existing.project_id, existing.version, false, existing.updated_at;
      return;
    end if;
  end if;
  select d.* into existing from public.diagrams d where d.id = p_id;
  if found then
    if existing.created_by is distinct from auth.uid() then
      raise exception 'id_taken' using errcode = 'DQ007';
    end if;
    return query select existing.id, existing.project_id, existing.version, false, existing.updated_at;
    return;
  end if;
  return query
    insert into public.diagrams as d (id, project_id, name, content, source_local_id)
    values (p_id, p_project, p_name, p_content, p_source_local_id)
    returning d.id, d.project_id, d.version, true, d.updated_at;
exception when unique_violation then
  -- A concurrent attempt of the same request won the race: return its row.
  return query
    select d.id, d.project_id, d.version, false, d.updated_at from public.diagrams d
    where d.id = p_id and d.created_by = auth.uid()
       or (p_source_local_id is not null and d.created_by = auth.uid() and d.source_local_id = p_source_local_id)
    limit 1;
  if not found then
    raise exception 'id_taken' using errcode = 'DQ007';
  end if;
end;
$$;

-- Saves a diagram only if nobody else saved it since `p_base_version`.
-- status: 'saved' (new version), 'duplicate' (this mutation was already applied),
-- 'conflict' (someone saved a newer version), 'not_found' (missing or not readable),
-- 'forbidden' (readable but the caller may not edit it).
create function public.save_diagram(
  p_id uuid, p_base_version integer, p_mutation_id uuid, p_name text, p_content json
) returns table (status text, version integer, updated_at timestamptz)
language plpgsql security invoker set search_path = '' as $$
declare
  cur record;
begin
  return query
    update public.diagrams d set name = p_name, content = p_content, last_mutation_id = p_mutation_id
    where d.id = p_id and d.version = p_base_version
    returning 'saved'::text, d.version, d.updated_at;
  if found then return; end if;
  select d.version, d.last_mutation_id, d.updated_at, d.project_id into cur from public.diagrams d where d.id = p_id;
  if not found then
    return query select 'not_found'::text, null::integer, null::timestamptz;
  elsif not public.can_edit_project(cur.project_id) then
    return query select 'forbidden'::text, null::integer, null::timestamptz;
  elsif cur.last_mutation_id = p_mutation_id then
    return query select 'duplicate'::text, cur.version, cur.updated_at;
  else
    return query select 'conflict'::text, cur.version, cur.updated_at;
  end if;
end;
$$;

-- Accepts an invitation for the signed-in user. The invitation must be pending, not expired,
-- and addressed to the user's own verified email address.
create function public.accept_project_invitation(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  inv public.project_invitations%rowtype;
  me record;
begin
  if auth.uid() is null then
    raise exception 'invitation_invalid' using errcode = 'DQ006';
  end if;
  select u.email, u.email_confirmed_at into me from auth.users u where u.id = auth.uid();
  select i.* into inv from public.project_invitations i
    where i.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
    for update;
  if not found or inv.revoked_at is not null or inv.accepted_at is not null or inv.expires_at <= now()
     or me.email_confirmed_at is null or lower(me.email) <> inv.email then
    raise exception 'invitation_invalid' using errcode = 'DQ006';
  end if;
  -- Free the invitation's seat first, then take it as a member.
  update public.project_invitations set accepted_at = now(), accepted_by = auth.uid() where id = inv.id;
  insert into public.project_members (project_id, user_id, role) values (inv.project_id, auth.uid(), inv.role)
    on conflict (project_id, user_id) do update set role = excluded.role;
  return inv.project_id;
end;
$$;

-- Collaborators of a project with their email, for the owner only.
create function public.project_collaborators(p_project uuid)
returns table (kind text, user_id uuid, invitation_id uuid, email text, role text, created_at timestamptz, expires_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select 'member', m.user_id, null::uuid, u.email::text, m.role, m.created_at, null::timestamptz
    from public.project_members m join auth.users u on u.id = m.user_id
    where m.project_id = p_project and public.is_project_owner(p_project)
  union all
  select 'invitation', null, i.id, i.email, i.role, i.created_at, i.expires_at
    from public.project_invitations i
    where i.project_id = p_project and i.accepted_at is null and i.revoked_at is null and i.expires_at > now()
      and public.is_project_owner(p_project)
  order by 6;
$$;

-- Liveness probe for /api/health: proves the API can reach the database.
create function public.health() returns boolean language sql stable set search_path = '' as $$ select true $$;

-- ---------------------------------------------------------------- admin (service role only)

create function public.admin_overview() returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'users', (select count(*) from auth.users),
    'projects', (select count(*) from public.projects),
    'public_projects', (select count(*) from public.projects where visibility = 'public'),
    'private_projects', (select count(*) from public.projects where visibility = 'private'),
    'diagrams', (select count(*) from public.diagrams),
    'storage_bytes', (select coalesce(sum(size_bytes), 0) from public.diagrams)
  );
$$;

create function public.admin_user_counts(p_ids uuid[])
returns table (user_id uuid, first_name text, last_name text, projects bigint, diagrams bigint)
language sql stable security definer set search_path = '' as $$
  select u.id, pr.first_name, pr.last_name,
    (select count(*) from public.projects p where p.owner_id = u.id),
    (select count(*) from public.diagrams d join public.projects p on p.id = d.project_id where p.owner_id = u.id)
  from unnest(p_ids) as u(id) left join public.profiles pr on pr.id = u.id;
$$;

create function public.admin_projects(p_limit integer, p_offset integer)
returns table (id uuid, name text, owner_id uuid, owner_email text, visibility text, is_default boolean,
               diagrams bigint, collaborators bigint, created_at timestamptz, updated_at timestamptz, total bigint)
language sql stable security definer set search_path = '' as $$
  select p.id, p.name, p.owner_id, u.email::text, p.visibility, p.is_default,
    (select count(*) from public.diagrams d where d.project_id = p.id),
    (select count(*) from public.project_members m where m.project_id = p.id),
    p.created_at, p.updated_at, count(*) over ()
  from public.projects p left join auth.users u on u.id = p.owner_id
  order by p.created_at desc
  limit least(greatest(p_limit, 1), 200) offset greatest(p_offset, 0);
$$;

create function public.admin_diagrams(p_limit integer, p_offset integer)
returns table (id uuid, name text, project_id uuid, project_name text, owner_email text, visibility text,
               size_bytes integer, created_at timestamptz, updated_at timestamptz, total bigint)
language sql stable security definer set search_path = '' as $$
  select d.id, d.name, p.id, p.name, u.email::text, p.visibility, d.size_bytes, d.created_at, d.updated_at, count(*) over ()
  from public.diagrams d join public.projects p on p.id = d.project_id left join auth.users u on u.id = p.owner_id
  order by d.updated_at desc
  limit least(greatest(p_limit, 1), 200) offset greatest(p_offset, 0);
$$;

-- ---------------------------------------------------------------- privileges
-- Supabase grants everything on new objects to anon/authenticated by default. Start from
-- nothing and grant only what each role needs; RLS then filters rows.

revoke all on public.profiles, public.projects, public.project_members, public.project_invitations,
  public.diagrams, public.terms_acceptances from anon, authenticated;

grant select on public.projects, public.diagrams to anon;
grant select, update (first_name, last_name) on public.profiles to authenticated;
grant select, delete on public.projects to authenticated;
grant insert (name, visibility, owner_id) on public.projects to authenticated;
grant update (name, visibility) on public.projects to authenticated;
grant select, delete on public.project_members to authenticated;
grant update (role) on public.project_members to authenticated;
grant select, delete on public.project_invitations to authenticated;
grant insert (project_id, email, role, token_hash, invited_by, expires_at) on public.project_invitations to authenticated;
grant update (revoked_at) on public.project_invitations to authenticated;
grant select, delete on public.diagrams to authenticated;
grant insert (id, project_id, name, content, source_local_id) on public.diagrams to authenticated;
grant update (name, content, last_mutation_id) on public.diagrams to authenticated;
grant select on public.terms_acceptances to authenticated;
grant insert (user_id, terms_version) on public.terms_acceptances to authenticated;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.health() to anon, authenticated;
grant execute on function public.is_project_owner(uuid), public.project_role(uuid),
  public.can_read_project(uuid), public.can_edit_project(uuid), public.diagram_limit(boolean) to anon, authenticated;
grant execute on function public.create_diagram(uuid, uuid, text, json, text),
  public.save_diagram(uuid, integer, uuid, text, json),
  public.accept_project_invitation(text),
  public.project_collaborators(uuid) to authenticated;
grant execute on function public.admin_overview(), public.admin_user_counts(uuid[]),
  public.admin_projects(integer, integer), public.admin_diagrams(integer, integer) to service_role;

-- ---------------------------------------------------------------- row level security

alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.project_members enable row level security;
alter table public.project_invitations enable row level security;
alter table public.diagrams enable row level security;
alter table public.terms_acceptances enable row level security;

create policy profiles_select_own on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Public projects are readable by anyone; private ones only by the owner and members.
create policy projects_select on public.projects for select to anon, authenticated
  using (visibility = 'public' or owner_id = (select auth.uid()) or public.can_read_project(id));
create policy projects_insert_own on public.projects for insert to authenticated
  with check (owner_id = (select auth.uid()) and not is_default);
create policy projects_update_owner on public.projects for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy projects_delete_owner on public.projects for delete to authenticated
  using (owner_id = (select auth.uid()) and not is_default);

-- Owners see every member; a member sees only their own membership.
create policy members_select on public.project_members for select to authenticated
  using (user_id = (select auth.uid()) or public.is_project_owner(project_id));
create policy members_update_owner on public.project_members for update to authenticated
  using (public.is_project_owner(project_id)) with check (public.is_project_owner(project_id));
-- The owner removes members; a member may leave.
create policy members_delete on public.project_members for delete to authenticated
  using (user_id = (select auth.uid()) or public.is_project_owner(project_id));

create policy invitations_owner_select on public.project_invitations for select to authenticated
  using (public.is_project_owner(project_id));
create policy invitations_owner_insert on public.project_invitations for insert to authenticated
  with check (public.is_project_owner(project_id) and invited_by = (select auth.uid()));
create policy invitations_owner_update on public.project_invitations for update to authenticated
  using (public.is_project_owner(project_id)) with check (public.is_project_owner(project_id));
create policy invitations_owner_delete on public.project_invitations for delete to authenticated
  using (public.is_project_owner(project_id));

create policy diagrams_select on public.diagrams for select to anon, authenticated
  using (public.can_read_project(project_id));
create policy diagrams_insert on public.diagrams for insert to authenticated
  with check (public.can_edit_project(project_id));
create policy diagrams_update on public.diagrams for update to authenticated
  using (public.can_edit_project(project_id)) with check (public.can_edit_project(project_id));
-- Only the owner deletes diagrams; editors can change them but not remove them.
create policy diagrams_delete_owner on public.diagrams for delete to authenticated
  using (public.is_project_owner(project_id));

create policy terms_select_own on public.terms_acceptances for select to authenticated
  using (user_id = (select auth.uid()));
create policy terms_insert_own on public.terms_acceptances for insert to authenticated
  with check (user_id = (select auth.uid()));
