-- ============================================================
-- 视频素材预览平台 · Supabase 初始化脚本
-- 在 Supabase 控制台 → SQL Editor 中粘贴并运行一次即可
-- ============================================================

-- 1) 分类表
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

-- 2) 视频表
create table if not exists public.videos (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text default '',
  category_id uuid references public.categories(id) on delete set null,
  video_path text not null,
  thumb_path text,
  duration real default 0,
  width int,
  height int,
  size bigint default 0,
  views int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists videos_category_idx on public.videos(category_id);

-- 3) 行级安全 + 表权限：公开平台，任何访客可读写（按需求“任何访客都能上传”）
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.categories to anon, authenticated;
grant select, insert, update, delete on public.videos to anon, authenticated;

alter table public.categories enable row level security;
alter table public.videos enable row level security;

drop policy if exists "public all categories" on public.categories;
create policy "public all categories" on public.categories for all to anon, authenticated using (true) with check (true);

drop policy if exists "public all videos" on public.videos;
create policy "public all videos" on public.videos for all to anon, authenticated using (true) with check (true);

-- 4) 播放量 +1
create or replace function public.increment_views(vid uuid)
returns void language sql security definer set search_path = public as $$
  update public.videos set views = views + 1 where id = vid;
$$;
grant execute on function public.increment_views(uuid) to anon, authenticated;

-- 5) 开启实时推送（侧边栏/列表实时刷新）
do $$ begin
  alter publication supabase_realtime add table public.videos;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.categories;
exception when duplicate_object then null; end $$;

-- 6) 存储桶：公开读取
insert into storage.buckets (id, name, public)
values ('videos', 'videos', true)
on conflict (id) do update set public = true;

drop policy if exists "videos public read" on storage.objects;
create policy "videos public read" on storage.objects for select to anon, authenticated using (bucket_id = 'videos');
drop policy if exists "videos public upload" on storage.objects;
create policy "videos public upload" on storage.objects for insert to anon, authenticated with check (bucket_id = 'videos');
drop policy if exists "videos public delete" on storage.objects;
create policy "videos public delete" on storage.objects for delete to anon, authenticated using (bucket_id = 'videos');

-- 7) 预置几个分类（可删）
insert into public.categories (name) values ('风景'), ('城市'), ('人物'), ('自然'), ('科技'), ('动画')
on conflict (name) do nothing;
