-- Admin dashboard: "Teams" tab. Every project's collaborators (members and invitations),
-- for the operator only (service role). Invitation tokens are never returned.
create function public.admin_teams(p_limit integer, p_offset integer)
returns table (project_id uuid, project_name text, owner_email text, kind text, email text, role text,
               status text, created_at timestamptz, expires_at timestamptz, total bigint)
language sql stable security definer set search_path = '' as $$
  with rows as (
    select m.project_id, 'member'::text as kind, u.email::text as email, m.role, 'active'::text as status,
           m.created_at, null::timestamptz as expires_at
    from public.project_members m left join auth.users u on u.id = m.user_id
    union all
    select i.project_id, 'invitation', i.email, i.role,
           case when i.accepted_at is not null then 'accepted'
                when i.revoked_at is not null then 'revoked'
                when i.expires_at < now() then 'expired'
                else 'pending' end,
           i.created_at, i.expires_at
    from public.project_invitations i
  )
  select r.project_id, p.name, o.email::text, r.kind, r.email, r.role, r.status, r.created_at, r.expires_at, count(*) over ()
  from rows r join public.projects p on p.id = r.project_id left join auth.users o on o.id = p.owner_id
  order by r.created_at desc
  limit least(greatest(p_limit, 1), 200) offset greatest(p_offset, 0);
$$;

revoke execute on function public.admin_teams(integer, integer) from public, anon, authenticated;
grant execute on function public.admin_teams(integer, integer) to service_role;
