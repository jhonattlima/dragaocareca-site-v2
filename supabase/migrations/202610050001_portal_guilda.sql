-- Portal da Guilda. Independent dc_ tables preserve the existing Top 5 data.
begin;
create schema if not exists dc_private;
revoke all on schema dc_private from public;
grant usage on schema dc_private to authenticated;

create table public.dc_profiles (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users(id) on delete set null,
  email text not null check (length(email) <= 254),
  display_name text not null check (length(display_name) between 1 and 80),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,79}$'),
  character_name text not null default '' check (length(character_name) <= 80),
  avatar_url text not null default '' check (avatar_url = '' or avatar_url ~ '^https://' or avatar_url ~ '^/[^/]'),
  bio text not null default '' check (length(bio) <= 600),
  role text not null default 'pending' check (role in ('pending','teleouvinte','guilder','admin')),
  status text not null default 'active' check (status in ('active','blocked')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create unique index dc_profiles_email_unique on public.dc_profiles (lower(email));
create table public.dc_support_periods (
  id uuid primary key default gen_random_uuid(), profile_id uuid not null references public.dc_profiles(id) on delete cascade,
  start_date date not null, end_date date check (end_date >= start_date),
  notes text not null default '' check(length(notes)<=600), created_at timestamptz not null default now()
);
create index dc_support_profile on public.dc_support_periods(profile_id);
create table public.dc_achievements (
  id uuid primary key default gen_random_uuid(), name text not null check(length(name) between 1 and 100),
  description text not null default '' check(length(description)<=600), image_url text not null default '',
  category text not null default 'feito', rarity text not null default 'Comum' check(rarity in ('Comum','Incomum','Raro','Épico','Lendário')),
  active boolean not null default true
);
create table public.dc_profile_achievements (
  id uuid primary key default gen_random_uuid(), profile_id uuid not null references public.dc_profiles(id) on delete cascade,
  achievement_id uuid not null references public.dc_achievements(id) on delete cascade,
  awarded_at date not null default current_date, awarded_by uuid references public.dc_profiles(id) on delete set null,
  notes text not null default '' check(length(notes)<=600), unique(profile_id,achievement_id)
);
create table public.dc_films (
  id uuid primary key default gen_random_uuid(), slug text unique not null check(slug ~ '^[a-z0-9][a-z0-9-]{1,99}$'),
  title text not null check(length(title) between 1 and 150), year integer not null check(year between 1888 and 2200),
  poster_url text not null default '', synopsis text not null default '' check(length(synopsis)<=2000), created_at timestamptz not null default now()
);
create table public.dc_film_sessions (
  id uuid primary key default gen_random_uuid(), film_id uuid not null unique references public.dc_films(id) on delete cascade,
  selected_by uuid references public.dc_profiles(id) on delete set null, watch_deadline date not null,
  discussion_date date, status text not null default 'proximo' check(status in ('proximo','em_andamento','encerrado'))
);
create table public.dc_film_reviews (
  id uuid primary key default gen_random_uuid(), film_id uuid not null references public.dc_films(id) on delete cascade,
  profile_id uuid not null references public.dc_profiles(id) on delete cascade,
  rating numeric not null check(rating between 0 and 5 and rating*2=trunc(rating*2)),
  comment text not null default '' check(length(comment)<=2000), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(film_id,profile_id)
);
create table public.dc_admin_audit_log (
  id bigint generated always as identity primary key, admin_user_id uuid references public.dc_profiles(id) on delete set null,
  action text not null, target_type text not null, target_id text, details jsonb not null, created_at timestamptz not null default now()
);

create function dc_private.is_admin() returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.dc_profiles where auth_user_id=auth.uid() and role='admin' and status='active');
$$;
create function dc_private.my_profile() returns uuid language sql stable security definer set search_path='' as $$
  select id from public.dc_profiles where auth_user_id=auth.uid() and status='active';
$$;
create function dc_private.can_review(p_film uuid) returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.dc_profiles p where p.auth_user_id=auth.uid() and p.status='active' and p.role in ('guilder','admin'))
    and exists(select 1 from public.dc_film_sessions s where s.film_id=p_film and s.status='em_andamento' and s.watch_deadline>=current_date);
$$;
revoke all on all functions in schema dc_private from public;
grant execute on all functions in schema dc_private to authenticated;

create function dc_private.attach_auth_profile() returns trigger language plpgsql security definer set search_path='' as $$
begin
  -- Supabase verifies Google before creating auth.users; application metadata never sets roles.
  if new.email_confirmed_at is null or new.raw_app_meta_data->>'provider' is distinct from 'google' then return new; end if;
  if new.email is null then raise exception 'O portal requer uma conta com e-mail.'; end if;
  update public.dc_profiles set auth_user_id=new.id,updated_at=now() where lower(email)=lower(new.email) and auth_user_id is null;
  if not found then
    insert into public.dc_profiles(auth_user_id,email,display_name,slug)
    values(new.id,new.email,left(coalesce(nullif(new.raw_user_meta_data->>'full_name',''),'Novo aventureiro'),80),'membro-'||replace(new.id::text,'-',''));
  end if;
  return new;
end;
$$;
create trigger dc_attach_auth_profile after insert or update of email_confirmed_at on auth.users for each row execute function dc_private.attach_auth_profile();

create function public.dc_update_my_profile(p_display_name text,p_character_name text,p_avatar_url text,p_bio text)
returns void language plpgsql security definer set search_path='' as $$
begin
  if dc_private.my_profile() is null then raise exception 'Perfil indisponível.'; end if;
  update public.dc_profiles set display_name=p_display_name,character_name=p_character_name,avatar_url=p_avatar_url,bio=p_bio,updated_at=now()
    where id=dc_private.my_profile();
end;
$$;
revoke all on function public.dc_update_my_profile(text,text,text,text) from public;
grant execute on function public.dc_update_my_profile(text,text,text,text) to authenticated;

-- Sum complete calendar months plus remaining 30-day blocks; gaps are never counted.
-- Merge adjacent/overlapping ranges defensively, including historical imports.
create function public.dc_support_months(p_profile uuid) returns integer language plpgsql stable security definer set search_path='' as $$
declare r daterange; start_on date; end_on date; anchor date; months integer; total integer:=0; days integer:=0;
begin
  if not exists(select 1 from public.dc_profiles where id=p_profile and status='active' and role<>'pending') then return 0; end if;
  for r in select unnest(range_agg(daterange(start_date,least(coalesce(end_date,current_date),current_date)+1,'[)')))
    from public.dc_support_periods where profile_id=p_profile and start_date<=current_date loop
    start_on:=lower(r); end_on:=upper(r);
    months:=(extract(year from end_on)-extract(year from start_on))*12+extract(month from end_on)-extract(month from start_on);
    anchor:=(start_on+make_interval(months=>months))::date;
    if anchor>end_on then months:=months-1; anchor:=(start_on+make_interval(months=>months))::date; end if;
    total:=total+months; days:=days+(end_on-anchor);
  end loop;
  return total+days/30;
end;
$$;
revoke all on function public.dc_support_months(uuid) from public;
grant execute on function public.dc_support_months(uuid) to anon,authenticated;

-- Never return email, authentication ids, private notes or individual support dates publicly.
create view public.dc_members_public with(security_barrier=true) as
  select id,display_name,slug,character_name,avatar_url,bio,role,created_at,public.dc_support_months(id) as support_months
  from public.dc_profiles where status='active' and role<>'pending';
create view public.dc_achievements_public with(security_barrier=true) as
  select a.id,a.name,a.description,a.image_url,a.category,a.rarity from public.dc_achievements a where active;
create view public.dc_member_achievements_public with(security_barrier=true) as
  select pa.profile_id,pa.awarded_at,a.id,a.name,a.description,a.image_url,a.category,a.rarity
  from public.dc_profile_achievements pa join public.dc_achievements a on a.id=pa.achievement_id
  join public.dc_profiles p on p.id=pa.profile_id where a.active and p.status='active' and p.role<>'pending';
create view public.dc_reviews_public with(security_barrier=true) as
  select r.id,r.film_id,r.profile_id,r.rating,r.comment,r.updated_at,p.display_name,p.slug
  from public.dc_film_reviews r join public.dc_profiles p on p.id=r.profile_id where p.status='active' and p.role<>'pending';

alter table public.dc_profiles enable row level security;
alter table public.dc_support_periods enable row level security;
alter table public.dc_achievements enable row level security;
alter table public.dc_profile_achievements enable row level security;
alter table public.dc_films enable row level security;
alter table public.dc_film_sessions enable row level security;
alter table public.dc_film_reviews enable row level security;
alter table public.dc_admin_audit_log enable row level security;
create policy dc_profile_read on public.dc_profiles for select to authenticated using(auth_user_id=auth.uid() or dc_private.is_admin());
create policy dc_profile_admin on public.dc_profiles for all to authenticated using(dc_private.is_admin()) with check(dc_private.is_admin());
create policy dc_support_read on public.dc_support_periods for select to authenticated using(profile_id=dc_private.my_profile() or dc_private.is_admin());
create policy dc_support_admin on public.dc_support_periods for all to authenticated using(dc_private.is_admin()) with check(dc_private.is_admin());
create policy dc_achievement_admin on public.dc_achievements for all to authenticated using(dc_private.is_admin()) with check(dc_private.is_admin());
create policy dc_award_read on public.dc_profile_achievements for select to authenticated using(profile_id=dc_private.my_profile() or dc_private.is_admin());
create policy dc_award_admin on public.dc_profile_achievements for all to authenticated using(dc_private.is_admin()) with check(dc_private.is_admin());
create policy dc_films_read on public.dc_films for select to anon,authenticated using(true);
create policy dc_films_admin on public.dc_films for all to authenticated using(dc_private.is_admin()) with check(dc_private.is_admin());
create policy dc_sessions_read on public.dc_film_sessions for select to anon,authenticated using(true);
create policy dc_sessions_admin on public.dc_film_sessions for all to authenticated using(dc_private.is_admin()) with check(dc_private.is_admin());
create policy dc_review_read on public.dc_film_reviews for select to authenticated using(profile_id=dc_private.my_profile() or dc_private.is_admin());
create policy dc_review_insert on public.dc_film_reviews for insert to authenticated with check(profile_id=dc_private.my_profile() and dc_private.can_review(film_id));
create policy dc_review_update on public.dc_film_reviews for update to authenticated using(profile_id=dc_private.my_profile() and dc_private.can_review(film_id)) with check(profile_id=dc_private.my_profile() and dc_private.can_review(film_id));
create policy dc_review_moderate on public.dc_film_reviews for delete to authenticated using(dc_private.is_admin());
create policy dc_audit_read on public.dc_admin_audit_log for select to authenticated using(dc_private.is_admin());

revoke all on public.dc_profiles,public.dc_support_periods,public.dc_achievements,public.dc_profile_achievements,public.dc_films,public.dc_film_sessions,public.dc_film_reviews,public.dc_admin_audit_log from anon,authenticated;
grant select,insert,update,delete on public.dc_profiles,public.dc_support_periods,public.dc_achievements,public.dc_profile_achievements,public.dc_films,public.dc_film_sessions,public.dc_film_reviews to authenticated;
grant select on public.dc_admin_audit_log to authenticated;
grant select on public.dc_films,public.dc_film_sessions to anon;
grant select on public.dc_members_public,public.dc_achievements_public,public.dc_member_achievements_public,public.dc_reviews_public to anon,authenticated;

create function dc_private.audit_change() returns trigger language plpgsql security definer set search_path='' as $$
declare actor uuid; item jsonb;
begin
  select id into actor from public.dc_profiles where auth_user_id=auth.uid() and role='admin';
  item:=case when tg_op='DELETE' then to_jsonb(old) else to_jsonb(new) end;
  if actor is not null then
    insert into public.dc_admin_audit_log(admin_user_id,action,target_type,target_id,details)
    values(actor,tg_op,tg_table_name,item->>'id',jsonb_build_object('before',case when tg_op<>'INSERT' then to_jsonb(old) else null end,'after',case when tg_op<>'DELETE' then to_jsonb(new) else null end));
  end if;
  return coalesce(new,old);
end;
$$;
create function dc_private.touch_updated_at() returns trigger language plpgsql set search_path='' as $$ begin new.updated_at:=now(); return new; end; $$;
create trigger dc_profile_touch before update on public.dc_profiles for each row execute function dc_private.touch_updated_at();
create trigger dc_review_touch before update on public.dc_film_reviews for each row execute function dc_private.touch_updated_at();
do $$ declare name text; begin foreach name in array array['dc_profiles','dc_support_periods','dc_achievements','dc_profile_achievements','dc_films','dc_film_sessions','dc_film_reviews'] loop
  execute format('create trigger dc_audit after insert or update or delete on public.%I for each row execute function dc_private.audit_change()',name);
end loop; end $$;
-- Trigger helpers are not callable through the Data API.
revoke all on function dc_private.attach_auth_profile(),dc_private.audit_change(),dc_private.touch_updated_at() from public,anon,authenticated;
commit;
