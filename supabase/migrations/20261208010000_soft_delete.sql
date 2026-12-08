-- Soft delete ("logical removal") by the operator, from the admin dashboard.
--
-- Removing a user, project, team membership or diagram sets `deleted_at` instead of deleting
-- the row. From then on the row is invisible to everybody except the service role (RLS), it
-- no longer counts toward any quota, and the operator can restore it. Things removed
-- together share the same `deleted_at`, so a restore brings back exactly that set.
--
-- A user removing their own diagram, project or account still deletes for real (unchanged).
--
-- New error code: DQ008 parent_deleted (restore the project or user first).

alter table public.profiles add column deleted_at timestamptz;
alter table public.projects add column deleted_at timestamptz;
alter table public.project_members add column deleted_at timestamptz;
alter table public.diagrams add column deleted_at timestamptz;

drop index public.projects_one_default_per_owner;
create unique index projects_one_default_per_owner on public.projects (owner_id) where is_default and deleted_at is null;
drop index public.diagrams_migrated_once;
create unique index diagrams_migrated_once on public.diagrams (created_by, source_local_id)
  where source_local_id is not null and deleted_at is null;

-- ---------------------------------------------------------------- helpers

create function public.account_active(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.profiles pr where pr.id = p_user and pr.deleted_at is not null);
$$;

create or replace function public.is_project_owner(p_project uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.projects p where p.id = p_project and p.deleted_at is null and p.owner_id = auth.uid());
$$;

create or replace function public.project_role(p_project uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when p.owner_id = auth.uid() then 'owner'
    else (select m.role from public.project_members m where m.project_id = p.id and m.user_id = auth.uid() and m.deleted_at is null)
  end
  from public.projects p where p.id = p_project and p.deleted_at is null;
$$;

create or replace function public.can_read_project(p_project uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.projects p
    where p.id = p_project and p.deleted_at is null
      and (p.visibility = 'public'
           or p.owner_id = auth.uid()
           or exists (select 1 from public.project_members m where m.project_id = p.id and m.user_id = auth.uid() and m.deleted_at is null))
  );
$$;

-- ---------------------------------------------------------------- quotas ignore removed rows

create or replace function public.projects_before_write() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' or (old.deleted_at is not null and new.deleted_at is null) then
    -- One lock per owner: concurrent inserts (or restores) for one account run one at a time.
    perform pg_advisory_xact_lock(hashtextextended('dac:projects:' || new.owner_id::text, 0));
    if (select count(*) from public.projects where owner_id = new.owner_id and deleted_at is null and id <> new.id) >= 3 then
      raise exception 'project_limit' using errcode = 'DQ001', hint = 'An account can have up to 3 projects, Default included.';
    end if;
  end if;
  if tg_op = 'INSERT' then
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

create or replace function public.diagrams_before_write() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  proj_default boolean;
  used integer;
begin
  if tg_op = 'INSERT' or new.project_id is distinct from old.project_id
     or (old.deleted_at is not null and new.deleted_at is null) then
    -- Lock the target project row: concurrent inserts into one project queue up here.
    select p.is_default into proj_default from public.projects p
      where p.id = new.project_id and p.deleted_at is null for update;
    if not found then
      raise exception 'project_not_found' using errcode = '23503';
    end if;
    select count(*) into used from public.diagrams d
      where d.project_id = new.project_id and d.id <> new.id and d.deleted_at is null;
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
    if new.source_local_id is distinct from old.source_local_id
       or (new.created_by is distinct from old.created_by and new.created_by is not null) then
      raise exception 'immutable_field' using errcode = 'DQ005';
    end if;
    -- Removing or restoring is not an edit: the version and "updated" date stay.
    if new.deleted_at is distinct from old.deleted_at then
      new.version := old.version;
      new.updated_at := old.updated_at;
      new.updated_by := old.updated_by;
      new.created_at := old.created_at;
      return new;
    end if;
    new.version := old.version + 1;
    new.created_at := old.created_at;
  end if;
  new.updated_by := coalesce(auth.uid(), new.updated_by);
  new.updated_at := now();
  return new;
end;
$$;

create or replace function public.collaborators_before_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  owner uuid;
  used integer;
  invite_email text;
begin
  select p.owner_id into owner from public.projects p where p.id = new.project_id and p.deleted_at is null for update;
  if not found then
    raise exception 'project_not_found' using errcode = '23503';
  end if;
  if tg_table_name = 'project_members' then
    if new.user_id = owner then
      raise exception 'owner_is_not_a_member' using errcode = 'DQ006';
    end if;
    new.created_at := now();
  else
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
  select (select count(*) from public.project_members m where m.project_id = new.project_id and m.deleted_at is null)
       + (select count(*) from public.project_invitations i
           where i.project_id = new.project_id and i.accepted_at is null and i.revoked_at is null and i.expires_at > now())
    into used;
  if used >= 3 then
    raise exception 'collaborator_limit' using errcode = 'DQ003', hint = 'A project can have up to 3 collaborators.';
  end if;
  return new;
end;
$$;

create or replace function public.accept_project_invitation(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  inv public.project_invitations%rowtype;
  me record;
begin
  if auth.uid() is null or not public.account_active(auth.uid()) then
    raise exception 'invitation_invalid' using errcode = 'DQ006';
  end if;
  select u.email, u.email_confirmed_at into me from auth.users u where u.id = auth.uid();
  select i.* into inv from public.project_invitations i
    where i.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
    for update;
  if not found or inv.revoked_at is not null or inv.accepted_at is not null or inv.expires_at <= now()
     or me.email_confirmed_at is null or lower(me.email) <> inv.email
     or not exists (select 1 from public.projects p where p.id = inv.project_id and p.deleted_at is null) then
    raise exception 'invitation_invalid' using errcode = 'DQ006';
  end if;
  update public.project_invitations set accepted_at = now(), accepted_by = auth.uid() where id = inv.id;
  insert into public.project_members (project_id, user_id, role) values (inv.project_id, auth.uid(), inv.role)
    on conflict (project_id, user_id) do update set role = excluded.role, deleted_at = null, created_at = now();
  return inv.project_id;
end;
$$;

create or replace function public.project_collaborators(p_project uuid)
returns table (kind text, user_id uuid, invitation_id uuid, email text, role text, created_at timestamptz, expires_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select 'member', m.user_id, null::uuid, u.email::text, m.role, m.created_at, null::timestamptz
    from public.project_members m join auth.users u on u.id = m.user_id
    where m.project_id = p_project and m.deleted_at is null and public.is_project_owner(p_project)
  union all
  select 'invitation', null, i.id, i.email, i.role, i.created_at, i.expires_at
    from public.project_invitations i
    where i.project_id = p_project and i.accepted_at is null and i.revoked_at is null and i.expires_at > now()
      and public.is_project_owner(p_project)
  order by 6;
$$;

-- ---------------------------------------------------------------- row level security

drop policy projects_select on public.projects;
create policy projects_select on public.projects for select to anon, authenticated
  using (deleted_at is null and (visibility = 'public' or owner_id = (select auth.uid()) or public.can_read_project(id)));
drop policy projects_insert_own on public.projects;
create policy projects_insert_own on public.projects for insert to authenticated
  with check (owner_id = (select auth.uid()) and not is_default and public.account_active((select auth.uid())));
drop policy projects_update_owner on public.projects;
create policy projects_update_owner on public.projects for update to authenticated
  using (deleted_at is null and owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
drop policy projects_delete_owner on public.projects;
create policy projects_delete_owner on public.projects for delete to authenticated
  using (deleted_at is null and owner_id = (select auth.uid()) and not is_default);

drop policy members_select on public.project_members;
create policy members_select on public.project_members for select to authenticated
  using (deleted_at is null and (user_id = (select auth.uid()) or public.is_project_owner(project_id)));
drop policy members_update_owner on public.project_members;
create policy members_update_owner on public.project_members for update to authenticated
  using (deleted_at is null and public.is_project_owner(project_id)) with check (public.is_project_owner(project_id));
drop policy members_delete on public.project_members;
create policy members_delete on public.project_members for delete to authenticated
  using (deleted_at is null and (user_id = (select auth.uid()) or public.is_project_owner(project_id)));

drop policy diagrams_select on public.diagrams;
create policy diagrams_select on public.diagrams for select to anon, authenticated
  using (deleted_at is null and public.can_read_project(project_id));
drop policy diagrams_update on public.diagrams;
create policy diagrams_update on public.diagrams for update to authenticated
  using (deleted_at is null and public.can_edit_project(project_id)) with check (public.can_edit_project(project_id));
drop policy diagrams_delete_owner on public.diagrams;
create policy diagrams_delete_owner on public.diagrams for delete to authenticated
  using (deleted_at is null and public.is_project_owner(project_id));

-- ---------------------------------------------------------------- admin: remove and restore

create function public.admin_set_diagram_deleted(p_id uuid, p_deleted boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.diagrams where id = p_id) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if p_deleted then
    update public.diagrams set deleted_at = now() where id = p_id and deleted_at is null;
  else
    if exists (select 1 from public.diagrams d join public.projects p on p.id = d.project_id
               where d.id = p_id and p.deleted_at is not null) then
      raise exception 'parent_deleted' using errcode = 'DQ008', hint = 'Restore the project first.';
    end if;
    -- The trigger checks the project's diagram limit.
    update public.diagrams set deleted_at = null where id = p_id and deleted_at is not null;
  end if;
end;
$$;

create function public.admin_set_project_deleted(p_id uuid, p_deleted boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  proj public.projects%rowtype;
  t timestamptz;
begin
  select * into proj from public.projects where id = p_id for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if p_deleted then
    if proj.deleted_at is not null then return; end if;
    if proj.is_default then
      raise exception 'default_project' using errcode = 'DQ004', hint = 'Remove the user to remove their Default project.';
    end if;
    t := now();
    update public.projects set deleted_at = t where id = p_id;
    update public.diagrams set deleted_at = t where project_id = p_id and deleted_at is null;
    update public.project_members set deleted_at = t where project_id = p_id and deleted_at is null;
    update public.project_invitations set revoked_at = t where project_id = p_id and accepted_at is null and revoked_at is null;
  else
    if proj.deleted_at is null then return; end if;
    if not public.account_active(proj.owner_id) then
      raise exception 'parent_deleted' using errcode = 'DQ008', hint = 'Restore the user first.';
    end if;
    t := proj.deleted_at;
    update public.projects set deleted_at = null where id = p_id;
    update public.diagrams set deleted_at = null where project_id = p_id and deleted_at = t;
    update public.project_members set deleted_at = null where project_id = p_id and deleted_at = t;
  end if;
end;
$$;

create function public.admin_set_member_deleted(p_project uuid, p_user uuid, p_deleted boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  used integer;
begin
  perform 1 from public.projects p where p.id = p_project for update;
  if not exists (select 1 from public.project_members where project_id = p_project and user_id = p_user) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if p_deleted then
    update public.project_members set deleted_at = now() where project_id = p_project and user_id = p_user and deleted_at is null;
  else
    if exists (select 1 from public.projects where id = p_project and deleted_at is not null) or not public.account_active(p_user) then
      raise exception 'parent_deleted' using errcode = 'DQ008', hint = 'Restore the project and the user first.';
    end if;
    select (select count(*) from public.project_members m where m.project_id = p_project and m.deleted_at is null)
         + (select count(*) from public.project_invitations i
             where i.project_id = p_project and i.accepted_at is null and i.revoked_at is null and i.expires_at > now())
      into used;
    if used >= 3 then
      raise exception 'collaborator_limit' using errcode = 'DQ003';
    end if;
    update public.project_members set deleted_at = null where project_id = p_project and user_id = p_user;
  end if;
end;
$$;

create function public.admin_revoke_invitation(p_id uuid) returns void
language sql security definer set search_path = '' as $$
  update public.project_invitations set revoked_at = now() where id = p_id and accepted_at is null and revoked_at is null;
$$;

-- Removes (or restores) a user and everything that belongs to them: their profile, projects
-- (Default included), the diagrams in those projects, their memberships in other people's
-- projects and their projects' members; pending invitations from or to them are revoked.
-- Blocking sign-in (ban) is done by the server through Supabase Auth.
create function public.admin_set_user_deleted(p_user uuid, p_deleted boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  t timestamptz;
  addr text;
begin
  select lower(u.email) into addr from auth.users u where u.id = p_user;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  insert into public.profiles (id) values (p_user) on conflict (id) do nothing;
  select deleted_at into t from public.profiles where id = p_user for update;
  if p_deleted then
    if t is not null then return; end if;
    t := now();
    update public.profiles set deleted_at = t where id = p_user;
    update public.projects set deleted_at = t where owner_id = p_user and deleted_at is null;
    update public.diagrams d set deleted_at = t from public.projects p
      where p.id = d.project_id and p.owner_id = p_user and d.deleted_at is null;
    update public.project_members m set deleted_at = t
      where m.deleted_at is null
        and (m.user_id = p_user or m.project_id in (select p.id from public.projects p where p.owner_id = p_user));
    update public.project_invitations i set revoked_at = t
      where i.accepted_at is null and i.revoked_at is null
        and (i.email = addr or i.invited_by = p_user or i.project_id in (select p.id from public.projects p where p.owner_id = p_user));
  else
    if t is null then return; end if;
    update public.profiles set deleted_at = null where id = p_user;
    update public.projects set deleted_at = null where owner_id = p_user and deleted_at = t;
    update public.diagrams d set deleted_at = null from public.projects p
      where p.id = d.project_id and p.owner_id = p_user and d.deleted_at = t;
    update public.project_members m set deleted_at = null
      where m.deleted_at = t
        and (m.user_id = p_user or m.project_id in (select p.id from public.projects p where p.owner_id = p_user));
  end if;
end;
$$;

-- ---------------------------------------------------------------- admin lists (now with removed rows)

drop function public.admin_overview();
create function public.admin_overview() returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'users', (select count(*) from auth.users u where public.account_active(u.id)),
    'removed_users', (select count(*) from public.profiles where deleted_at is not null),
    'projects', (select count(*) from public.projects where deleted_at is null),
    'public_projects', (select count(*) from public.projects where deleted_at is null and visibility = 'public'),
    'private_projects', (select count(*) from public.projects where deleted_at is null and visibility = 'private'),
    'diagrams', (select count(*) from public.diagrams where deleted_at is null),
    'removed_diagrams', (select count(*) from public.diagrams where deleted_at is not null),
    'storage_bytes', (select coalesce(sum(size_bytes), 0) from public.diagrams)
  );
$$;

drop function public.admin_user_counts(uuid[]);
create function public.admin_user_counts(p_ids uuid[])
returns table (user_id uuid, first_name text, last_name text, projects bigint, diagrams bigint, deleted_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select u.id, pr.first_name, pr.last_name,
    (select count(*) from public.projects p where p.owner_id = u.id and p.deleted_at is null),
    (select count(*) from public.diagrams d join public.projects p on p.id = d.project_id
      where p.owner_id = u.id and d.deleted_at is null and p.deleted_at is null),
    pr.deleted_at
  from unnest(p_ids) as u(id) left join public.profiles pr on pr.id = u.id;
$$;

drop function public.admin_projects(integer, integer);
create function public.admin_projects(p_limit integer, p_offset integer)
returns table (id uuid, name text, owner_id uuid, owner_email text, visibility text, is_default boolean,
               diagrams bigint, collaborators bigint, created_at timestamptz, updated_at timestamptz,
               deleted_at timestamptz, total bigint)
language sql stable security definer set search_path = '' as $$
  select p.id, p.name, p.owner_id, u.email::text, p.visibility, p.is_default,
    (select count(*) from public.diagrams d where d.project_id = p.id and (d.deleted_at is null or d.deleted_at = p.deleted_at)),
    (select count(*) from public.project_members m where m.project_id = p.id and (m.deleted_at is null or m.deleted_at = p.deleted_at)),
    p.created_at, p.updated_at, p.deleted_at, count(*) over ()
  from public.projects p left join auth.users u on u.id = p.owner_id
  order by p.deleted_at is not null, p.created_at desc
  limit least(greatest(p_limit, 1), 200) offset greatest(p_offset, 0);
$$;

drop function public.admin_diagrams(integer, integer);
create function public.admin_diagrams(p_limit integer, p_offset integer)
returns table (id uuid, name text, project_id uuid, project_name text, owner_email text, visibility text,
               size_bytes integer, created_at timestamptz, updated_at timestamptz, deleted_at timestamptz, total bigint)
language sql stable security definer set search_path = '' as $$
  select d.id, d.name, p.id, p.name, u.email::text, p.visibility, d.size_bytes, d.created_at, d.updated_at,
    d.deleted_at, count(*) over ()
  from public.diagrams d join public.projects p on p.id = d.project_id left join auth.users u on u.id = p.owner_id
  order by d.deleted_at is not null, d.updated_at desc
  limit least(greatest(p_limit, 1), 200) offset greatest(p_offset, 0);
$$;

drop function public.admin_teams(integer, integer);
create function public.admin_teams(p_limit integer, p_offset integer)
returns table (project_id uuid, project_name text, owner_email text, kind text, member_id uuid, invitation_id uuid,
               email text, role text, status text, created_at timestamptz, expires_at timestamptz, total bigint)
language sql stable security definer set search_path = '' as $$
  with rows as (
    select m.project_id, 'member'::text as kind, m.user_id as member_id, null::uuid as invitation_id,
           u.email::text as email, m.role,
           case when m.deleted_at is not null then 'removed' else 'active' end as status,
           m.created_at, null::timestamptz as expires_at
    from public.project_members m left join auth.users u on u.id = m.user_id
    union all
    select i.project_id, 'invitation', null, i.id, i.email, i.role,
           case when i.accepted_at is not null then 'accepted'
                when i.revoked_at is not null then 'revoked'
                when i.expires_at < now() then 'expired'
                else 'pending' end,
           i.created_at, i.expires_at
    from public.project_invitations i
  )
  select r.project_id, p.name, o.email::text, r.kind, r.member_id, r.invitation_id, r.email, r.role, r.status,
         r.created_at, r.expires_at, count(*) over ()
  from rows r join public.projects p on p.id = r.project_id left join auth.users o on o.id = p.owner_id
  order by r.created_at desc
  limit least(greatest(p_limit, 1), 200) offset greatest(p_offset, 0);
$$;

-- ---------------------------------------------------------------- privileges

revoke execute on function public.account_active(uuid),
  public.admin_set_diagram_deleted(uuid, boolean), public.admin_set_project_deleted(uuid, boolean),
  public.admin_set_member_deleted(uuid, uuid, boolean), public.admin_revoke_invitation(uuid),
  public.admin_set_user_deleted(uuid, boolean), public.admin_overview(), public.admin_user_counts(uuid[]),
  public.admin_projects(integer, integer), public.admin_diagrams(integer, integer), public.admin_teams(integer, integer)
  from public, anon, authenticated;
grant execute on function public.account_active(uuid) to anon, authenticated;
grant execute on function
  public.admin_set_diagram_deleted(uuid, boolean), public.admin_set_project_deleted(uuid, boolean),
  public.admin_set_member_deleted(uuid, uuid, boolean), public.admin_revoke_invitation(uuid),
  public.admin_set_user_deleted(uuid, boolean), public.admin_overview(), public.admin_user_counts(uuid[]),
  public.admin_projects(integer, integer), public.admin_diagrams(integer, integer), public.admin_teams(integer, integer)
  to service_role;
