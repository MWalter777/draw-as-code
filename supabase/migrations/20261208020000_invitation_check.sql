-- Lets the invitation page tell, before accepting, whether the signed-in account is the one
-- the invitation was sent to. Only the holder of the link (the secret token) can ask, and the
-- invited address comes back partly hidden (j•••@example.com).
--
-- status: 'ok' (pending, and for this account), 'wrong_account' (pending, another address),
-- 'unverified' (right address, but this account's email is not verified), 'invalid'.
create function public.check_project_invitation(p_token text)
returns table (status text, invited_email text, project_name text)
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
  select i.email, i.accepted_at, i.revoked_at, i.expires_at, p.name, p.deleted_at into inv
    from public.project_invitations i join public.projects p on p.id = i.project_id
    where i.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex');
  if not found or inv.accepted_at is not null or inv.revoked_at is not null or inv.expires_at <= now() or inv.deleted_at is not null then
    return query select 'invalid'::text, null::text, null::text;
    return;
  end if;
  masked := left(split_part(inv.email, '@', 1), 1) || '•••@' || split_part(inv.email, '@', 2);
  select lower(u.email) as email, u.email_confirmed_at into me from auth.users u where u.id = auth.uid();
  if me.email is distinct from inv.email then
    return query select 'wrong_account'::text, masked, inv.name;
  elsif me.email_confirmed_at is null then
    return query select 'unverified'::text, masked, inv.name;
  else
    return query select 'ok'::text, masked, inv.name;
  end if;
end;
$$;

revoke execute on function public.check_project_invitation(text) from public, anon;
grant execute on function public.check_project_invitation(text) to authenticated;
