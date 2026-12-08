-- Reports: document pages made of a title, sections (subtitle, description, content and an
-- optional diagram) and a footer. A report has its own visibility and its own team:
--
--   * 5 reports per account (removed ones do not count)
--   * 1 MiB per report, measured on the stored JSON text
--   * 3 collaborators per report (members + pending invitations), viewer or editor
--
-- A diagram inside a report is a copy (snapshot) taken when it is added, so readers of a
-- report never need access to the project the diagram came from.
--
-- New error codes: DQ009 report_limit, 23514 report_max_size (check constraint).

-- ---------------------------------------------------------------- tables

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  visibility text not null default 'private' check (visibility in ('private', 'public')),
  content json not null,
  version integer not null default 1,
  last_mutation_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint report_max_size check (octet_length(content::text) <= 1048576)
);
create index reports_owner_idx on public.reports (owner_id, updated_at desc);

create table public.report_members (
  report_id uuid not null references public.reports (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('viewer', 'editor')),
  created_at timestamptz not null default now(),
  primary key (report_id, user_id)
);
create index report_members_user_idx on public.report_members (user_id);

create table public.report_invitations (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports (id) on delete cascade,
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
create unique index report_invitations_one_pending on public.report_invitations (report_id, email)
  where accepted_at is null and revoked_at is null;

-- ---------------------------------------------------------------- helpers

create function public.report_role(p_report uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when r.owner_id = auth.uid() then 'owner'
    else (select m.role from public.report_members m where m.report_id = r.id and m.user_id = auth.uid())
  end
  from public.reports r
  where r.id = p_report and r.deleted_at is null and public.account_active(r.owner_id);
$$;

create function public.is_report_owner(p_report uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.report_role(p_report) = 'owner', false);
$$;

create function public.can_read_report(p_report uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.reports r
    where r.id = p_report and r.deleted_at is null and public.account_active(r.owner_id)
      and (r.visibility = 'public' or public.report_role(r.id) is not null)
  );
$$;

create function public.can_edit_report(p_report uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.report_role(p_report) in ('owner', 'editor'), false);
$$;

-- ---------------------------------------------------------------- rules and quotas

create function public.reports_before_write() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  used integer;
  counts_now boolean;
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null and new.owner_id <> auth.uid() then
      raise exception 'immutable_field' using errcode = 'DQ005';
    end if;
    new.version := 1;
    new.created_at := now();
    new.updated_at := now();
    new.last_mutation_id := null;
    counts_now := new.deleted_at is null;
  else
    if new.owner_id <> old.owner_id or new.id <> old.id or new.created_at <> old.created_at then
      raise exception 'immutable_field' using errcode = 'DQ005';
    end if;
    -- Only the owner changes who can see it (editors change the words, not the audience).
    if new.visibility <> old.visibility and auth.uid() is not null and auth.uid() <> old.owner_id then
      raise exception 'owner_only' using errcode = '42501';
    end if;
    if new.title is distinct from old.title or new.content::text is distinct from old.content::text then
      new.version := old.version + 1;
      new.updated_at := now();
    else
      new.version := old.version;
      new.updated_at := old.updated_at;
    end if;
    counts_now := old.deleted_at is not null and new.deleted_at is null; -- a restore takes a seat again
  end if;
  if counts_now then
    perform pg_advisory_xact_lock(hashtext('reports:' || new.owner_id::text));
    select count(*) into used from public.reports r
      where r.owner_id = new.owner_id and r.deleted_at is null and r.id <> new.id;
    if used >= 5 then
      raise exception 'report_limit' using errcode = 'DQ009', hint = 'An account can have up to 5 reports.';
    end if;
  end if;
  return new;
end;
$$;

create trigger reports_before_write
  before insert or update on public.reports
  for each row execute function public.reports_before_write();

create function public.report_collaborators_before_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  owner uuid;
  used integer;
  owner_email text;
begin
  select r.owner_id into owner from public.reports r where r.id = new.report_id for update;
  if not found then
    raise exception 'report_not_found' using errcode = '23503';
  end if;
  if tg_table_name = 'report_members' then
    if new.user_id = owner then
      raise exception 'owner_is_not_a_member' using errcode = 'DQ006';
    end if;
    new.created_at := now();
  else
    update public.report_invitations set revoked_at = now()
      where report_id = new.report_id and email = new.email
        and accepted_at is null and revoked_at is null and expires_at <= now();
    select u.email into owner_email from auth.users u where u.id = owner;
    if lower(owner_email) = new.email then
      raise exception 'owner_is_not_a_member' using errcode = 'DQ006';
    end if;
    new.created_at := now();
    new.expires_at := now() + interval '14 days';
    new.accepted_at := null;
    new.accepted_by := null;
    new.revoked_at := null;
  end if;
  select (select count(*) from public.report_members m where m.report_id = new.report_id)
       + (select count(*) from public.report_invitations i
           where i.report_id = new.report_id and i.accepted_at is null and i.revoked_at is null and i.expires_at > now())
    into used;
  if used >= 3 then
    raise exception 'collaborator_limit' using errcode = 'DQ003', hint = 'A report can have up to 3 collaborators.';
  end if;
  return new;
end;
$$;

create trigger report_members_before_insert
  before insert on public.report_members
  for each row execute function public.report_collaborators_before_insert();
create trigger report_invitations_before_insert
  before insert on public.report_invitations
  for each row execute function public.report_collaborators_before_insert();

-- ---------------------------------------------------------------- RPCs

-- Compare-and-set save, like save_diagram: a stale base version answers 'conflict', a
-- repeated mutation id answers 'duplicate'. Runs as the caller, so RLS applies.
create function public.save_report(
  p_id uuid, p_base_version integer, p_mutation_id uuid, p_title text, p_content json
) returns table (status text, version integer, updated_at timestamptz)
language plpgsql security invoker set search_path = '' as $$
declare
  cur record;
begin
  return query
    update public.reports r set title = p_title, content = p_content, last_mutation_id = p_mutation_id
    where r.id = p_id and r.version = p_base_version and r.deleted_at is null
    returning 'saved'::text, r.version, r.updated_at;
  if found then return; end if;
  select r.version, r.last_mutation_id, r.updated_at into cur from public.reports r where r.id = p_id and r.deleted_at is null;
  if not found or not public.can_read_report(p_id) then
    return query select 'not_found'::text, null::integer, null::timestamptz;
  elsif not public.can_edit_report(p_id) then
    return query select 'forbidden'::text, null::integer, null::timestamptz;
  elsif cur.last_mutation_id = p_mutation_id then
    return query select 'duplicate'::text, cur.version, cur.updated_at;
  else
    return query select 'conflict'::text, cur.version, cur.updated_at;
  end if;
end;
$$;

-- Reports the caller owns or was invited to (metadata only).
create function public.my_reports()
returns table (id uuid, title text, visibility text, role text, owner_email text, size_bytes integer, version integer, created_at timestamptz, updated_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select r.id, r.title, r.visibility, public.report_role(r.id), u.email::text,
         octet_length(r.content::text), r.version, r.created_at, r.updated_at
    from public.reports r join auth.users u on u.id = r.owner_id
    where r.deleted_at is null and public.account_active(r.owner_id)
      and (r.owner_id = auth.uid() or exists (select 1 from public.report_members m where m.report_id = r.id and m.user_id = auth.uid()))
    order by r.updated_at desc;
$$;

create function public.accept_report_invitation(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  inv public.report_invitations%rowtype;
  me record;
begin
  if auth.uid() is null or not public.account_active(auth.uid()) then
    raise exception 'invitation_invalid' using errcode = 'DQ006';
  end if;
  select u.email, u.email_confirmed_at into me from auth.users u where u.id = auth.uid();
  select i.* into inv from public.report_invitations i
    where i.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
    for update;
  if not found or inv.revoked_at is not null or inv.accepted_at is not null or inv.expires_at <= now()
     or me.email_confirmed_at is null or lower(me.email) <> inv.email
     or not exists (select 1 from public.reports r where r.id = inv.report_id and r.deleted_at is null and public.account_active(r.owner_id)) then
    raise exception 'invitation_invalid' using errcode = 'DQ006';
  end if;
  update public.report_invitations set accepted_at = now(), accepted_by = auth.uid() where id = inv.id;
  insert into public.report_members (report_id, user_id, role) values (inv.report_id, auth.uid(), inv.role)
    on conflict (report_id, user_id) do update set role = excluded.role;
  return inv.report_id;
end;
$$;

-- Before accepting: is the link pending, and is it for the signed-in account?
create function public.check_report_invitation(p_token text)
returns table (status text, invited_email text, report_title text)
language plpgsql stable security definer set search_path = '' as $$
declare
  inv record;
  me record;
  masked text;
begin
  if auth.uid() is null then
    return query select 'invalid'::text, null::text, null::text;
    return;
  end if;
  select i.email, i.accepted_at, i.revoked_at, i.expires_at, r.title, r.deleted_at, r.owner_id into inv
    from public.report_invitations i join public.reports r on r.id = i.report_id
    where i.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex');
  if not found or inv.accepted_at is not null or inv.revoked_at is not null or inv.expires_at <= now()
     or inv.deleted_at is not null or not public.account_active(inv.owner_id) then
    return query select 'invalid'::text, null::text, null::text;
    return;
  end if;
  masked := left(split_part(inv.email, '@', 1), 1) || '•••@' || split_part(inv.email, '@', 2);
  select lower(u.email) as email, u.email_confirmed_at into me from auth.users u where u.id = auth.uid();
  if me.email is distinct from inv.email then
    return query select 'wrong_account'::text, masked, inv.title;
  elsif me.email_confirmed_at is null then
    return query select 'unverified'::text, masked, inv.title;
  else
    return query select 'ok'::text, masked, inv.title;
  end if;
end;
$$;

-- "Copy link" on a pending invitation: a new hash replaces the old one; 14 fresh days.
create function public.renew_report_invitation(p_report uuid, p_invitation uuid, p_token_hash text)
returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_email text;
begin
  if not public.is_report_owner(p_report) then
    return null;
  end if;
  update public.report_invitations
     set token_hash = p_token_hash, expires_at = now() + interval '14 days'
   where id = p_invitation and report_id = p_report and accepted_at is null and revoked_at is null
  returning email into v_email;
  return v_email;
end;
$$;

-- Members and pending invitations of a report, with their email, for the owner only.
create function public.report_collaborators(p_report uuid)
returns table (kind text, user_id uuid, invitation_id uuid, email text, role text, created_at timestamptz, expires_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select 'member', m.user_id, null::uuid, u.email::text, m.role, m.created_at, null::timestamptz
    from public.report_members m join auth.users u on u.id = m.user_id
    where m.report_id = p_report and public.is_report_owner(p_report)
  union all
  select 'invitation', null, i.id, i.email, i.role, i.created_at, i.expires_at
    from public.report_invitations i
    where i.report_id = p_report and i.accepted_at is null and i.revoked_at is null and i.expires_at > now()
      and public.is_report_owner(p_report)
  order by 6;
$$;

-- ---------------------------------------------------------------- admin (service role only)

create function public.admin_reports(p_limit integer, p_offset integer)
returns table (id uuid, title text, owner_email text, visibility text, size_bytes integer, members bigint, created_at timestamptz, updated_at timestamptz, deleted_at timestamptz, total bigint)
language sql stable security definer set search_path = '' as $$
  select r.id, r.title, u.email::text, r.visibility, octet_length(r.content::text),
         (select count(*) from public.report_members m where m.report_id = r.id), r.created_at, r.updated_at, r.deleted_at,
         count(*) over ()
    from public.reports r join auth.users u on u.id = r.owner_id
    order by r.updated_at desc
    limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0);
$$;

create function public.admin_set_report_deleted(p_id uuid, p_deleted boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.reports where id = p_id) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if p_deleted then
    update public.reports set deleted_at = now() where id = p_id and deleted_at is null;
  else
    if exists (select 1 from public.reports r where r.id = p_id and not public.account_active(r.owner_id)) then
      raise exception 'parent_deleted' using errcode = 'DQ008', hint = 'Restore the user first.';
    end if;
    update public.reports set deleted_at = null where id = p_id and deleted_at is not null; -- the trigger checks the limit
  end if;
end;
$$;

create function public.admin_report_content(p_id uuid)
returns table (id uuid, title text, content json)
language sql stable security definer set search_path = '' as $$
  select r.id, r.title, r.content from public.reports r where r.id = p_id;
$$;

-- ---------------------------------------------------------------- privileges

revoke all on public.reports, public.report_members, public.report_invitations from anon, authenticated;
grant select on public.reports to anon;
grant select, delete on public.reports to authenticated;
grant insert (id, title, visibility, content, owner_id) on public.reports to authenticated;
grant update (title, visibility, content, last_mutation_id) on public.reports to authenticated;
grant select, delete on public.report_members to authenticated;
grant update (role) on public.report_members to authenticated;
grant select, delete on public.report_invitations to authenticated;
grant insert (report_id, email, role, token_hash, invited_by) on public.report_invitations to authenticated;
grant update (revoked_at) on public.report_invitations to authenticated;

revoke execute on function public.report_role(uuid), public.is_report_owner(uuid), public.can_read_report(uuid),
  public.can_edit_report(uuid), public.save_report(uuid, integer, uuid, text, json), public.my_reports(),
  public.accept_report_invitation(text), public.check_report_invitation(text),
  public.renew_report_invitation(uuid, uuid, text), public.report_collaborators(uuid),
  public.admin_reports(integer, integer), public.admin_set_report_deleted(uuid, boolean), public.admin_report_content(uuid)
  from public, anon, authenticated;
grant execute on function public.report_role(uuid), public.is_report_owner(uuid), public.can_read_report(uuid),
  public.can_edit_report(uuid) to anon, authenticated;
grant execute on function public.save_report(uuid, integer, uuid, text, json), public.my_reports(),
  public.accept_report_invitation(text), public.check_report_invitation(text),
  public.renew_report_invitation(uuid, uuid, text), public.report_collaborators(uuid) to authenticated;
grant execute on function public.admin_reports(integer, integer), public.admin_set_report_deleted(uuid, boolean),
  public.admin_report_content(uuid) to service_role;

-- ---------------------------------------------------------------- row level security

alter table public.reports enable row level security;
alter table public.report_members enable row level security;
alter table public.report_invitations enable row level security;

create policy reports_select on public.reports for select to anon, authenticated
  using (public.can_read_report(id));
create policy reports_insert_own on public.reports for insert to authenticated
  with check (owner_id = (select auth.uid()) and public.account_active((select auth.uid())));
create policy reports_update on public.reports for update to authenticated
  using (public.can_edit_report(id)) with check (public.can_edit_report(id));
create policy reports_delete_owner on public.reports for delete to authenticated
  using (public.is_report_owner(id));

create policy report_members_select on public.report_members for select to authenticated
  using (user_id = (select auth.uid()) or public.is_report_owner(report_id));
create policy report_members_update_owner on public.report_members for update to authenticated
  using (public.is_report_owner(report_id)) with check (public.is_report_owner(report_id));
create policy report_members_delete on public.report_members for delete to authenticated
  using (user_id = (select auth.uid()) or public.is_report_owner(report_id));

create policy report_invitations_owner_select on public.report_invitations for select to authenticated
  using (public.is_report_owner(report_id));
create policy report_invitations_owner_insert on public.report_invitations for insert to authenticated
  with check (public.is_report_owner(report_id) and invited_by = (select auth.uid()));
create policy report_invitations_owner_update on public.report_invitations for update to authenticated
  using (public.is_report_owner(report_id)) with check (public.is_report_owner(report_id));
create policy report_invitations_owner_delete on public.report_invitations for delete to authenticated
  using (public.is_report_owner(report_id));
