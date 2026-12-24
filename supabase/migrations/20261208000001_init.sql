-- Ludópatas Funcionales — esquema inicial (Fase 1 / MVP)
-- Convenciones: todo en UTC (timestamptz). La "fecha de pick" se calcula en America/Mexico_City.

create extension if not exists pgcrypto;

-- ───────────────────────────── Catálogos ─────────────────────────────
create table public.leagues (
  id          text primary key,              -- 'ligamx' | 'ligamx_femenil' (solo primera división)
  name        text not null,
  sport       text not null,                 -- 'soccer'
  odds_api_key text,                         -- p.ej. soccer_mexico_ligamx
  active      boolean not null default true
);

insert into public.leagues (id, name, sport, odds_api_key) values
  ('ligamx', 'Liga MX', 'soccer', 'soccer_mexico_ligamx'),
  ('ligamx_femenil', 'Liga MX Femenil', 'soccer', null);  -- sin fuente de momios aún (ver docs/DECISIONS.md)

create table public.teams (
  id         bigserial primary key,
  league_id  text not null references public.leagues(id),
  name       text not null,                  -- nombre canónico mostrado
  short_name text,
  slug       text not null,
  aliases    text[] not null default '{}',   -- nombres usados por cada proveedor
  unique (league_id, slug)
);
create index teams_aliases_gin on public.teams using gin (aliases);

-- ───────────────────────────── Partidos y momios ─────────────────────────────
create table public.matches (
  id            bigserial primary key,
  league_id     text not null references public.leagues(id),
  season        text,
  kickoff       timestamptz not null,
  home_team_id  bigint not null references public.teams(id),
  away_team_id  bigint not null references public.teams(id),
  home_score    int,
  away_score    int,
  status        text not null default 'scheduled' check (status in ('scheduled','live','final','postponed','cancelled')),
  odds_event_id text unique,                 -- id de The Odds API
  source_key    text unique,                 -- llave estable de históricos (football-data)
  slug          text not null unique,        -- para páginas SEO /pronosticos/[slug]
  odds_checked_at timestamptz,               -- última consulta de momios ML/totales
  btts_checked_at timestamptz,               -- última consulta de BTTS (mercado por evento)
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index matches_kickoff_idx on public.matches (kickoff);
create index matches_league_kickoff_idx on public.matches (league_id, kickoff);

create table public.odds_snapshots (
  id          bigserial primary key,
  match_id    bigint not null references public.matches(id) on delete cascade,
  bookmaker   text not null,                 -- 'pinnacle', 'bet365', 'avg_close', ...
  market      text not null check (market in ('ml','ou25','btts')),
  selection   text not null check (selection in ('home','draw','away','over','under','yes','no')),
  price       numeric(8,3) not null check (price > 1),
  captured_at timestamptz not null default now(),
  is_closing  boolean not null default false
);
create index odds_snap_match_idx on public.odds_snapshots (match_id, market, selection, captured_at desc);

-- ───────────────────────────── Modelo y picks ─────────────────────────────
create table public.model_runs (
  id         bigserial primary key,
  league_id  text not null references public.leagues(id),
  version    text not null,
  fitted_at  timestamptz not null default now(),
  as_of      timestamptz not null,           -- datos usados hasta esta fecha
  n_matches  int not null,
  params     jsonb not null,
  metrics    jsonb not null default '{}'
);
create index model_runs_league_idx on public.model_runs (league_id, fitted_at desc);

create table public.picks (
  id             bigserial primary key,
  match_id       bigint not null references public.matches(id) on delete cascade,
  league_id      text not null references public.leagues(id),
  market         text not null check (market in ('ml','ou25','btts')),
  selection      text not null check (selection in ('home','draw','away','over','under','yes','no')),
  source         text not null default 'live' check (source in ('live','backtest')),
  model_run_id   bigint references public.model_runs(id),
  pick_date      date not null,              -- día (CDMX) del partido
  model_prob     numeric(6,5) not null,
  market_prob    numeric(6,5),               -- prob. consenso sin vig
  best_price     numeric(8,3) not null,      -- mejor momio actual (o al publicar)
  best_book      text,
  implied_prob   numeric(6,5) not null,      -- 1 / best_price
  edge           numeric(7,5) not null,      -- model_prob - implied_prob
  ev             numeric(7,5) not null,      -- model_prob * price - 1
  tier           text not null check (tier in ('max','high','medium','low','none')),
  is_featured    boolean not null default false,
  day_rank       int,
  anomaly_flags  text[] not null default '{}',
  -- candidate: se recalcula con cada momio nuevo · shadow: congelado sin publicar (modo sombra)
  -- published: congelado y visible · void: anulado
  status         text not null default 'candidate' check (status in ('candidate','shadow','published','void')),
  published_at   timestamptz,               -- momento en que se congeló (publicó o registró en sombra)
  taken_price    numeric(8,3),               -- momio "tomado" al publicar
  closing_price  numeric(8,3),
  clv            numeric(7,5),               -- taken/closing - 1
  result         text not null default 'pending' check (result in ('pending','win','loss','push','void')),
  profit_units   numeric(8,3),               -- stake plano de 1u
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (match_id, market, selection, source)
);
create index picks_date_idx on public.picks (pick_date desc, edge desc);
create index picks_status_idx on public.picks (status, result);

-- Probabilidades externas (p. ej. tu modelo BTTS ya validado contra cierre). Tienen prioridad sobre el motor interno.
create table public.model_overrides (
  match_id   bigint not null references public.matches(id) on delete cascade,
  market     text not null check (market in ('ml','ou25','btts')),
  selection  text not null check (selection in ('home','draw','away','over','under','yes','no')),
  prob       numeric(6,5) not null check (prob > 0 and prob < 1),
  source     text not null default 'manual',
  created_at timestamptz not null default now(),
  primary key (match_id, market, selection)
);

create table public.content_items (
  id           bigserial primary key,
  kind         text not null check (kind in ('pick_analysis','daily_summary','social_post','alert_text')),
  pick_id      bigint references public.picks(id) on delete cascade,
  content_date date not null,
  channel      text,                         -- 'web','telegram','tiktok','instagram'
  title        text,
  body         text not null,
  status       text not null default 'pending' check (status in ('pending','approved','rejected','published')),
  model        text,
  guardrail_flags text[] not null default '{}',
  approved_by  uuid,
  approved_at  timestamptz,
  published_at timestamptz,
  created_at   timestamptz not null default now()
);
create index content_date_idx on public.content_items (content_date desc, kind);

-- ───────────────────────────── Usuarios y cobro ─────────────────────────────
create table public.profiles (
  id                  uuid primary key references auth.users(id) on delete cascade,
  email               text,
  display_name        text,
  is_admin            boolean not null default false,
  alert_channel       text not null default 'telegram' check (alert_channel in ('telegram','whatsapp','email','none')),
  telegram_chat_id    text,
  telegram_link_token text unique default encode(gen_random_bytes(12), 'hex'),
  whatsapp_number     text,
  age_confirmed_at    timestamptz,
  marketing_opt_in    boolean not null default false,
  attribution         jsonb not null default '{}',   -- utm_*, referrer, landing, promo
  created_at          timestamptz not null default now()
);

create table public.customers (
  user_id            uuid primary key references auth.users(id) on delete cascade,
  stripe_customer_id text not null unique
);

create table public.subscriptions (
  id                   text primary key,             -- stripe subscription id
  user_id              uuid not null references auth.users(id) on delete cascade,
  status               text not null,                -- trialing, active, past_due, canceled, ...
  price_id             text,
  cancel_at_period_end boolean not null default false,
  current_period_end   timestamptz,
  trial_end            timestamptz,
  canceled_at          timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create index subscriptions_user_idx on public.subscriptions (user_id);

create table public.user_bets (
  id            bigserial primary key,
  user_id       uuid not null references auth.users(id) on delete cascade,
  pick_id       bigint references public.picks(id) on delete set null,
  description   text not null,
  market        text,
  odds          numeric(8,3) not null check (odds > 1),
  stake         numeric(12,2) not null check (stake > 0),
  bookmaker     text,
  placed_at     timestamptz not null default now(),
  closing_odds  numeric(8,3),
  result        text not null default 'pending' check (result in ('pending','win','loss','push','void')),
  profit        numeric(12,2),
  notes         text,
  created_at    timestamptz not null default now()
);
create index user_bets_user_idx on public.user_bets (user_id, placed_at desc);

-- ───────────────────────────── Operación ─────────────────────────────
create table public.alerts (
  id         bigserial primary key,
  pick_id    bigint references public.picks(id) on delete cascade,
  kind       text not null,                  -- 'line_move','new_max','daily_digest'
  dedupe_key text not null unique,
  payload    jsonb not null default '{}',
  recipients int not null default 0,
  sent_at    timestamptz not null default now()
);

create table public.pipeline_runs (
  id          bigserial primary key,
  job         text not null,
  started_at  timestamptz not null default now(),
  finished_at timestamptz,
  status      text not null default 'running' check (status in ('running','ok','error','skipped')),
  details     jsonb not null default '{}',
  error       text
);
create index pipeline_runs_job_idx on public.pipeline_runs (job, started_at desc);

create table public.app_settings (
  key   text primary key,
  value jsonb not null
);
insert into public.app_settings (key, value) values
  ('publish_mode', '"shadow"'),          -- 'shadow' = genera ranking sin publicar; 'live' = publica
  ('auto_approve_content', 'false'),
  ('public_history_sources', '["live"]'), -- agrega "backtest" solo cuando el backtest sea presentable
  ('market_blend', '0.5');

-- ───────────────────────────── Funciones ─────────────────────────────
create or replace function public.has_active_subscription(uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.subscriptions s
    where s.user_id = uid
      and s.status in ('trialing','active')
      and (s.current_period_end is null or s.current_period_end > now() - interval '1 day')
  ) or exists (select 1 from public.profiles p where p.id = uid and p.is_admin);
$$;

create or replace function public.is_admin(uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = uid), false);
$$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, attribution, age_confirmed_at, marketing_opt_in)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data -> 'attribution', '{}'::jsonb),
    case when (new.raw_user_meta_data ->> 'age_confirmed') = 'true' then now() end,
    coalesce((new.raw_user_meta_data ->> 'marketing_opt_in')::boolean, false)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;
create trigger picks_touch before update on public.picks for each row execute function public.touch_updated_at();
create trigger matches_touch before update on public.matches for each row execute function public.touch_updated_at();
create trigger subs_touch before update on public.subscriptions for each row execute function public.touch_updated_at();

-- ───────────────────────────── Vistas de transparencia ─────────────────────────────
-- Historial agregado: lo que sostiene la suscripción. Público (solo picks ya jugados).
create or replace view public.track_record with (security_invoker = true) as
select
  p.league_id,
  p.market,
  p.source,
  p.is_featured,
  p.status,
  count(*) filter (where p.result in ('win','loss','push'))          as settled,
  count(*) filter (where p.result = 'win')                          as wins,
  count(*) filter (where p.result = 'loss')                         as losses,
  coalesce(sum(p.profit_units), 0)                                  as units,
  case when count(*) filter (where p.result in ('win','loss','push')) > 0
       then coalesce(sum(p.profit_units), 0) / count(*) filter (where p.result in ('win','loss','push'))
  end                                                               as roi,
  avg(p.clv) filter (where p.clv is not null)                       as avg_clv,
  avg(case when p.clv > 0 then 1.0 when p.clv is not null then 0.0 end) as beat_close_rate,
  avg(p.edge)                                                       as avg_edge
from public.picks p
where p.status in ('published','shadow') and p.result <> 'pending'
group by 1,2,3,4,5;

-- ───────────────────────────── RLS ─────────────────────────────
alter table public.leagues        enable row level security;
alter table public.teams          enable row level security;
alter table public.matches        enable row level security;
alter table public.odds_snapshots enable row level security;
alter table public.model_runs     enable row level security;
alter table public.picks          enable row level security;
alter table public.content_items  enable row level security;
alter table public.model_overrides enable row level security;
alter table public.profiles       enable row level security;
alter table public.customers      enable row level security;
alter table public.subscriptions  enable row level security;
alter table public.user_bets      enable row level security;
alter table public.alerts         enable row level security;
alter table public.pipeline_runs  enable row level security;
alter table public.app_settings   enable row level security;

create policy "public read leagues" on public.leagues for select using (true);
create policy "public read teams"   on public.teams   for select using (true);
create policy "public read matches" on public.matches for select using (true);

-- Picks: el historial (partidos ya iniciados) es público; los picks vigentes solo para suscriptores.
create policy "picks history public" on public.picks for select using (
  status = 'published' and (result <> 'pending' or exists (
    select 1 from public.matches m where m.id = picks.match_id and m.kickoff <= now()
  ))
);
create policy "picks live for subscribers" on public.picks for select to authenticated using (
  status = 'published' and public.has_active_subscription(auth.uid())
);
create policy "picks admin" on public.picks for select to authenticated using (public.is_admin(auth.uid()));

create policy "content for subscribers" on public.content_items for select to authenticated using (
  (status in ('approved','published') and public.has_active_subscription(auth.uid())) or public.is_admin(auth.uid())
);

create policy "own profile read" on public.profiles for select to authenticated using (id = auth.uid());
create policy "own profile update" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
revoke update on public.profiles from authenticated;
grant update (display_name, alert_channel, whatsapp_number, marketing_opt_in) on public.profiles to authenticated;

create policy "own customer" on public.customers for select to authenticated using (user_id = auth.uid());
create policy "own subscription" on public.subscriptions for select to authenticated using (user_id = auth.uid());

create policy "own bets select" on public.user_bets for select to authenticated using (user_id = auth.uid());
create policy "own bets insert" on public.user_bets for insert to authenticated with check (user_id = auth.uid());
create policy "own bets update" on public.user_bets for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own bets delete" on public.user_bets for delete to authenticated using (user_id = auth.uid());

create policy "admin read runs"     on public.pipeline_runs for select to authenticated using (public.is_admin(auth.uid()));
create policy "admin read alerts"   on public.alerts        for select to authenticated using (public.is_admin(auth.uid()));
create policy "admin read models"   on public.model_runs    for select to authenticated using (public.is_admin(auth.uid()));
create policy "admin read odds"     on public.odds_snapshots for select to authenticated using (public.is_admin(auth.uid()));
create policy "admin read settings" on public.app_settings  for select to authenticated using (public.is_admin(auth.uid()));
-- Escrituras de pipeline/cobro: solo service role (bypassa RLS).
