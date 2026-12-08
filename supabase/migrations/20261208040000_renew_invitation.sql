-- "Copy link" on a pending invitation. Only the hash of an invitation link is stored, so the
-- old link can never be shown again: the owner gets a new link instead. The new hash replaces
-- the old one (so the earlier link stops working) and the 14 days start again.
-- Returns the invited email, or null when there is no such pending invitation for an owner.
create function public.renew_project_invitation(p_project uuid, p_invitation uuid, p_token_hash text)
returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_email text;
begin
  if not public.is_project_owner(p_project) then
    return null;
  end if;
  update public.project_invitations
     set token_hash = p_token_hash, expires_at = now() + interval '14 days'
   where id = p_invitation and project_id = p_project and accepted_at is null and revoked_at is null
  returning email into v_email;
  return v_email;
end;
$$;

revoke execute on function public.renew_project_invitation(uuid, uuid, text) from public, anon;
grant execute on function public.renew_project_invitation(uuid, uuid, text) to authenticated;
