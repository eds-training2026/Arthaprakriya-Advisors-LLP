import { z } from "zod";

export const DEFAULT_SCORING_CONFIG = {
  disciplineMatchPts: 14,
  cityMatchPts: 6,
  budgetMatchPts: 4,
  priorityEachPts: 2,
  priorityMaxPts: 4,
  subjectMatchPts: 3,
  minScore: 72,
  maxScore: 97,
} as const;

export type ScoringConfig = {
  disciplineMatchPts: number;
  cityMatchPts: number;
  budgetMatchPts: number;
  priorityEachPts: number;
  priorityMaxPts: number;
  subjectMatchPts: number;
  minScore: number;
  maxScore: number;
};

export function isSafeAssetOrHttpUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/")) {
    return !trimmed.startsWith("//");
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

const safeOptionalUrlSchema = z
  .string()
  .trim()
  .max(1000, "URL is too long")
  .refine((value) => value === "" || isSafeAssetOrHttpUrl(value), {
    message: "Enter a valid https://, http://, or site-relative / image URL",
  });

const safeRequiredImageSchema = z
  .string()
  .trim()
  .min(1, "Image URL is required")
  .max(1000, "Image URL is too long")
  .refine(isSafeAssetOrHttpUrl, {
    message: "Image must use https://, http://, or a site-relative / path",
  });

export const scoringConfigSchema = z
  .object({
    disciplineMatchPts: z.number().int().min(0).max(50),
    cityMatchPts: z.number().int().min(0).max(40),
    budgetMatchPts: z.number().int().min(0).max(40),
    priorityEachPts: z.number().int().min(0).max(20),
    priorityMaxPts: z.number().int().min(0).max(40),
    subjectMatchPts: z.number().int().min(0).max(30),
    minScore: z.number().int().min(0).max(99),
    maxScore: z.number().int().min(1).max(100),
  })
  .refine((val) => val.minScore < val.maxScore, {
    message: "Minimum score floor must be lower than maximum score cap",
    path: ["maxScore"],
  });

export const collegeInputSchema = z.object({
  id: z
    .string()
    .trim()
    .min(2, "College slug ID is required")
    .max(80)
    .regex(/^[a-z0-9-]+$/, "Use lowercase letters, numbers, and hyphens only"),
  name: z.string().trim().min(2, "College name is required").max(160),
  city: z.string().trim().min(2, "City is required").max(80),
  location: z.string().trim().min(2, "Location is required").max(120),
  discipline: z.string().trim().min(2, "Discipline is required").max(100),
  course: z.string().trim().min(2, "Course title is required").max(160),
  fee: z.string().trim().min(1, "Fee label is required").max(60),
  annualFeeLakhs: z.number().min(0).max(100),
  duration: z.string().trim().min(2, "Duration is required").max(80),
  accreditation: z.string().trim().min(2, "Accreditation is required").max(160),
  highlights: z.array(z.string().trim().min(1).max(60)).min(1, "Add at least one highlight").max(8),
  overview: z.string().trim().min(10, "Overview must be at least 10 characters").max(1200),
  defaultTag: z.string().trim().min(2, "Default badge label is required").max(60),
  baseScore: z.number().int().min(0).max(100),
  image: safeRequiredImageSchema,
  website: safeOptionalUrlSchema,
  isPublished: z.boolean().default(true),
});

export const collegeImageInputSchema = z.object({
  id: z.string().uuid().optional(),
  collegeId: z.string().trim().min(2).max(80),
  imageUrl: safeRequiredImageSchema,
  storagePath: z.string().trim().max(400).nullable().optional(),
  label: z.string().trim().min(1, "Photo label is required").max(80),
  caption: z.string().trim().min(1, "Caption is required").max(220),
  sortOrder: z.number().int().min(0).max(500).default(0),
});

export const quizQuestionInputSchema = z.object({
  id: z.string().trim().min(1).max(80),
  stepOrder: z.number().int().min(1).max(30),
  title: z.string().trim().min(4, "Question title is required").max(180),
  description: z.string().trim().min(4, "Description is required").max(260),
  aside: z.string().trim().min(3, "Side banner headline is required").max(140),
  options: z.array(z.string().trim().min(1).max(120)).min(2, "Provide at least 2 options").max(12),
  images: z.array(safeRequiredImageSchema).min(1, "Provide at least 1 side image").max(6),
  multi: z.boolean().default(false),
});

export const adminUserInputSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").max(255),
  displayName: z.string().trim().min(1, "Name is required").max(120),
  role: z.enum(["owner", "editor"]).default("editor"),
});

export const imageUploadInputSchema = z.object({
  collegeId: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .regex(/^[a-z0-9-]+$/),
  fileName: z.string().trim().min(1).max(140),
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  base64Data: z.string().min(16).max(7_500_000),
});

export const previewPasswordInputSchema = z.object({
  email: z.string().trim().email("Enter a valid admin email").max(255),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
});

export type AdminCollegeRecord = z.infer<typeof collegeInputSchema> & {
  gallery: AdminCollegeImageRecord[];
  updatedAt?: string;
};

export type AdminCollegeImageRecord = {
  id: string;
  collegeId: string;
  imageUrl: string;
  storagePath: string | null;
  label: string;
  caption: string;
  sortOrder: number;
};

export type AdminQuizQuestionRecord = z.infer<typeof quizQuestionInputSchema>;

export type AdminUserRecord = {
  email: string;
  displayName: string;
  role: "owner" | "editor";
  createdAt: string;
};

export type AdminEnquiryRecord = {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  interest: string | null;
  message: string | null;
  college: string | null;
  quizAnswers: Record<string, string> | null;
  createdAt: string;
};

export const SUPABASE_SETUP_SQL = `-- Arthaprakriya Admin Dashboard & Dynamic Catalog Schema
-- Run in Lovable Cloud / Supabase SQL Editor after enabling Google Auth provider.

-- 1. Allowlisted admin accounts
create table if not exists public.admin_users (
  email text primary key check (email = lower(email)),
  display_name text not null,
  role text not null default 'editor' check (role in ('owner', 'editor')),
  created_at timestamptz not null default now()
);

-- Helper for RLS: verifies authenticated caller's JWT email is in admin_users
create or replace function public.is_arthaprakriya_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_users
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

-- 2. Colleges catalog
create table if not exists public.colleges (
  id text primary key,
  name text not null,
  city text not null,
  location text not null,
  discipline text not null,
  course text not null,
  fee text not null,
  annual_fee_lakhs numeric(6,2) not null default 0,
  duration text not null,
  accreditation text not null,
  highlights text[] not null default '{}',
  overview text not null,
  default_tag text not null,
  base_score integer not null default 75,
  hero_image_url text not null,
  website text not null default '',
  is_published boolean not null default true,
  updated_at timestamptz not null default now()
);

-- 3. College-specific campus gallery images
create table if not exists public.college_images (
  id uuid primary key default gen_random_uuid(),
  college_id text not null references public.colleges(id) on delete cascade,
  image_url text not null,
  storage_path text,
  label text not null,
  caption text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- 4. Quiz questions
create table if not exists public.quiz_questions (
  id text primary key,
  step_order integer not null,
  title text not null,
  description text not null,
  aside text not null,
  options jsonb not null default '[]'::jsonb,
  images jsonb not null default '[]'::jsonb,
  is_multi boolean not null default false,
  updated_at timestamptz not null default now()
);

-- 5. Global match score calculation config (single row)
create table if not exists public.scoring_config (
  id integer primary key default 1 check (id = 1),
  discipline_match_pts integer not null default 14,
  city_match_pts integer not null default 6,
  budget_match_pts integer not null default 4,
  priority_each_pts integer not null default 2,
  priority_max_pts integer not null default 4,
  subject_match_pts integer not null default 3,
  min_score integer not null default 72,
  max_score integer not null default 97,
  updated_at timestamptz not null default now()
);

insert into public.scoring_config (id) values (1) on conflict (id) do nothing;

-- Seed initial owner admin (replace with your Google/Email login address)
-- insert into public.admin_users (email, display_name, role)
-- values ('aem.eds.training@gmail.com', 'Primary Admin', 'owner')
-- on conflict (email) do nothing;

-- 6. Row Level Security
alter table public.admin_users enable row level security;
alter table public.colleges enable row level security;
alter table public.college_images enable row level security;
alter table public.quiz_questions enable row level security;
alter table public.scoring_config enable row level security;
alter table public.advisor_enquiries enable row level security;

-- Public read access for published discovery content
create policy "Public read published colleges" on public.colleges
  for select using (is_published = true or public.is_arthaprakriya_admin());
create policy "Public read college images" on public.college_images
  for select using (true);
create policy "Public read quiz questions" on public.quiz_questions
  for select using (true);
create policy "Public read scoring config" on public.scoring_config
  for select using (true);

-- Admin-only full access
create policy "Admins manage admin_users" on public.admin_users
  for all using (public.is_arthaprakriya_admin()) with check (public.is_arthaprakriya_admin());
create policy "Admins manage colleges" on public.colleges
  for all using (public.is_arthaprakriya_admin()) with check (public.is_arthaprakriya_admin());
create policy "Admins manage college_images" on public.college_images
  for all using (public.is_arthaprakriya_admin()) with check (public.is_arthaprakriya_admin());
create policy "Admins manage quiz_questions" on public.quiz_questions
  for all using (public.is_arthaprakriya_admin()) with check (public.is_arthaprakriya_admin());
create policy "Admins manage scoring_config" on public.scoring_config
  for all using (public.is_arthaprakriya_admin()) with check (public.is_arthaprakriya_admin());
create policy "Admins view and delete enquiries" on public.advisor_enquiries
  for select using (public.is_arthaprakriya_admin());
create policy "Admins delete enquiries" on public.advisor_enquiries
  for delete using (public.is_arthaprakriya_admin());

-- 7. Supabase Storage bucket for uploaded college photos
insert into storage.buckets (id, name, public)
values ('college-media', 'college-media', true)
on conflict (id) do nothing;

create policy "Public read college media" on storage.objects
  for select using (bucket_id = 'college-media');
create policy "Admins upload college media" on storage.objects
  for insert with check (bucket_id = 'college-media' and public.is_arthaprakriya_admin());
create policy "Admins delete college media" on storage.objects
  for delete using (bucket_id = 'college-media' and public.is_arthaprakriya_admin());
`;
