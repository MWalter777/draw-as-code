-- Admin dashboard "Copy link" on a pending invitation: same as renew_project_invitation, but
-- for any project, and only through the service role (the dashboard checks the admin first).
-- Returns the invited email, or null when the invitation is not pending.
create function public.admin_renew_invitation(p_id uuid, p_token_hash text)
returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_email text;
begin
  update public.project_invitations i
     set token_hash = p_token_hash, expires_at = now() + interval '14 days'
   where i.id = p_id and i.accepted_at is null and i.revoked_at is null
     and exists (select 1 from public.projects p where p.id = i.project_id and p.deleted_at is null)
  returning i.email into v_email;
  return v_email;
end;
$$;

revoke execute on function public.admin_renew_invitation(uuid, text) from public, anon, authenticated;
grant execute on function public.admin_renew_invitation(uuid, text) to service_role;
