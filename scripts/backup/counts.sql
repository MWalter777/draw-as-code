-- Deterministic summary of the data, compared before and after a restore.
-- The checksum covers every diagram's id, version and exact stored content.
select 'auth.users=' || count(*) from auth.users
union all select 'profiles=' || count(*) from public.profiles
union all select 'projects=' || count(*) from public.projects
union all select 'projects.public=' || count(*) filter (where visibility = 'public') from public.projects
union all select 'project_members=' || count(*) from public.project_members
union all select 'project_invitations=' || count(*) from public.project_invitations
union all select 'terms_acceptances=' || count(*) from public.terms_acceptances
union all select 'diagrams=' || count(*) from public.diagrams
union all select 'diagrams.bytes=' || coalesce(sum(size_bytes), 0) from public.diagrams
union all select 'diagrams.checksum=' || md5(coalesce(string_agg(id::text || ':' || version || ':' || md5(content::text), ',' order by id), '')) from public.diagrams
union all select 'projects.checksum=' || md5(coalesce(string_agg(id::text || ':' || owner_id || ':' || name || ':' || visibility, ',' order by id), '')) from public.projects;
