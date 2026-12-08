-- Admin dashboard preview: one diagram's content (removed diagrams included), for the
-- operator only. Like the other admin reads, it goes through a function instead of giving
-- the service role direct access to the tables.
create function public.admin_diagram_content(p_id uuid)
returns table (id uuid, name text, content json)
language sql stable security definer set search_path = '' as $$
  select d.id, d.name, d.content from public.diagrams d where d.id = p_id;
$$;

revoke execute on function public.admin_diagram_content(uuid) from public, anon, authenticated;
grant execute on function public.admin_diagram_content(uuid) to service_role;
