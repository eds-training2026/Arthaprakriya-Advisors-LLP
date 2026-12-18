import crypto from "node:crypto";
import { getRequest } from "@tanstack/react-start/server";

import {
  DEFAULT_SCORING_CONFIG,
  type AdminCollegeImageRecord,
  type AdminCollegeRecord,
  type AdminEnquiryRecord,
  type AdminQuizQuestionRecord,
  type AdminUserRecord,
  type ScoringConfig,
} from "@/lib/admin-schema";
import { colleges as defaultColleges, questions as defaultQuestions } from "@/lib/colleges";
import { listPreviewEnquiries, removePreviewEnquiry } from "@/lib/preview-enquiries.server";
import { savePreviewMedia } from "@/lib/preview-media.server";

export type AdminActor = {
  email: string;
  displayName: string;
  provider: "supabase" | "preview";
  isAdmin: boolean;
};

export type SupabaseHealthStatus = {
  envConfigured: boolean;
  tablesReady: boolean;
  missingTables: string[];
  storageReady: boolean;
  usingSeedFallback: boolean;
};

type CollegeDbRow = {
  id: string;
  name: string;
  city: string;
  location: string;
  discipline: string;
  course: string;
  fee: string;
  annual_fee_lakhs: number;
  duration: string;
  accreditation: string;
  highlights: string[] | null;
  overview: string;
  default_tag: string;
  base_score: number;
  hero_image_url: string;
  website: string | null;
  is_published: boolean;
  updated_at: string;
};

type CollegeImageDbRow = {
  id: string;
  college_id: string;
  image_url: string;
  storage_path: string | null;
  label: string;
  caption: string;
  sort_order: number;
};

type QuizQuestionDbRow = {
  id: string;
  step_order: number;
  title: string;
  description: string;
  aside: string;
  options: string[] | null;
  images: string[] | null;
  is_multi: boolean;
};

type ScoringConfigDbRow = {
  id: number;
  discipline_match_pts: number;
  city_match_pts: number;
  budget_match_pts: number;
  priority_each_pts: number;
  priority_max_pts: number;
  subject_match_pts: number;
  min_score: number;
  max_score: number;
};

type AdminUserDbRow = {
  email: string;
  display_name: string;
  role: "owner" | "editor";
  created_at: string;
};

type DynamicSupabaseClient = {
  from: (table: string) => {
    select: (columns: string) => DynamicQueryBuilder;
    insert: (values: unknown) => DynamicQueryBuilder;
    upsert: (values: unknown, options?: { onConflict?: string }) => DynamicQueryBuilder;
    update: (values: unknown) => DynamicQueryBuilder;
    delete: () => DynamicQueryBuilder;
  };
};

type DynamicQueryResult = Promise<{
  data: unknown;
  error: { code?: string; message: string } | null;
}>;

type DynamicQueryBuilder = DynamicQueryResult & {
  eq: (col: string, val: unknown) => DynamicQueryBuilder;
  order: (col: string, opts?: { ascending?: boolean }) => DynamicQueryBuilder;
  maybeSingle: () => DynamicQueryResult;
};

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const RUNTIME_FALLBACK_SECRET = crypto.randomBytes(32);

function getSessionSigningKey(): Buffer {
  const configured = process.env["ADMIN_SESSION_SECRET"]?.trim();
  if (configured) {
    return crypto.createHash("sha256").update(configured).digest();
  }
  return RUNTIME_FALLBACK_SECRET;
}

export function isSupabaseConfiguredOnServer(): boolean {
  return Boolean(
    process.env["SUPABASE_URL"] &&
    process.env["SUPABASE_SERVICE_ROLE_KEY"] &&
    (process.env["SUPABASE_PUBLISHABLE_KEY"] || process.env["VITE_SUPABASE_PUBLISHABLE_KEY"]),
  );
}

function parseAllowlistedEmailsEnv(): Set<string> {
  const raw = process.env["ADMIN_EMAILS"] ?? "";
  return new Set(
    raw
      .split(",")
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean),
  );
}

function isMissingRelationError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    (error.message ?? "").toLowerCase().includes("does not exist") ||
    (error.message ?? "").toLowerCase().includes("could not find the table")
  );
}

// Preview in-memory catalog store (active only when Supabase env or tables are absent)
type PreviewCatalogState = {
  colleges: AdminCollegeRecord[];
  questions: AdminQuizQuestionRecord[];
  scoringConfig: ScoringConfig;
  adminUsers: AdminUserRecord[];
  claimedAdmin: {
    email: string;
    salt: string;
    hashHex: string;
    displayName: string;
  } | null;
};

function createInitialPreviewState(): PreviewCatalogState {
  const initialColleges: AdminCollegeRecord[] = defaultColleges.map((college) => ({
    id: college.id,
    name: college.name,
    city: college.city,
    location: college.location,
    discipline: college.discipline,
    course: college.course,
    fee: college.fee,
    annualFeeLakhs: college.annualFeeLakhs,
    duration: college.duration,
    accreditation: college.accreditation,
    highlights: [...college.highlights],
    overview: college.overview,
    defaultTag: college.defaultTag,
    baseScore: college.baseScore,
    image: college.image,
    website: college.website,
    isPublished: true,
    gallery: college.gallery.map((photo, index) => ({
      id: crypto.randomUUID(),
      collegeId: college.id,
      imageUrl: photo.src,
      storagePath: null,
      label: photo.label,
      caption: photo.caption,
      sortOrder: index,
    })),
    updatedAt: new Date().toISOString(),
  }));

  const initialQuestions: AdminQuizQuestionRecord[] = defaultQuestions.map((question, index) => ({
    id: `step-${index + 1}`,
    stepOrder: index + 1,
    title: question.title,
    description: question.description,
    aside: question.aside,
    options: [...question.options],
    images: [...question.images],
    multi: Boolean(question.multi),
  }));

  const envAdmins = Array.from(parseAllowlistedEmailsEnv()).map((email, index) => ({
    email,
    displayName: email.split("@")[0] ?? "Admin",
    role: index === 0 ? ("owner" as const) : ("editor" as const),
    createdAt: new Date().toISOString(),
  }));

  return {
    colleges: initialColleges,
    questions: initialQuestions,
    scoringConfig: { ...DEFAULT_SCORING_CONFIG },
    adminUsers: envAdmins,
    claimedAdmin: null,
  };
}

const previewStore = createInitialPreviewState();

function signPreviewToken(email: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      email: email.toLowerCase(),
      exp: Date.now() + 1000 * 60 * 60 * 24,
    }),
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSessionSigningKey())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

function verifyPreviewToken(token: string): string | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;
  const expected = crypto
    .createHmac("sha256", getSessionSigningKey())
    .update(payload)
    .digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      email?: unknown;
      exp?: unknown;
    };
    if (typeof parsed.email !== "string" || typeof parsed.exp !== "number") return null;
    if (Date.now() > parsed.exp) return null;
    return parsed.email.trim().toLowerCase();
  } catch {
    return null;
  }
}

function extractBearerToken(): string | null {
  const request = getRequest();
  const header = request?.headers.get("authorization");
  if (!header || !header.startsWith("Bearer ")) return null;
  const token = header.slice("Bearer ".length).trim();
  return token || null;
}

export async function getCurrentActor(): Promise<AdminActor | null> {
  const token = extractBearerToken();
  if (!token) return null;

  if (isSupabaseConfiguredOnServer()) {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.auth.getUser(token);
    if (error || !data.user?.email) return null;
    const email = data.user.email.trim().toLowerCase();
    const displayName =
      (typeof data.user.user_metadata?.["full_name"] === "string"
        ? data.user.user_metadata["full_name"]
        : undefined) ??
      email.split("@")[0] ??
      "Admin";

    const envAllow = parseAllowlistedEmailsEnv();
    let isAdmin = envAllow.has(email);

    if (!isAdmin) {
      const db = supabaseAdmin as unknown as DynamicSupabaseClient;
      const { data: adminRow, error: adminErr } = await db
        .from("admin_users")
        .select("email, display_name, role, created_at")
        .eq("email", email)
        .maybeSingle();
      if (!adminErr && adminRow) {
        isAdmin = true;
      }
    }

    return { email, displayName, provider: "supabase", isAdmin };
  }

  const email = verifyPreviewToken(token);
  if (!email) return null;
  const matchedAdmin = previewStore.adminUsers.find((entry) => entry.email.toLowerCase() === email);
  const allowMatch = parseAllowlistedEmailsEnv().has(email) || Boolean(matchedAdmin);
  return {
    email,
    displayName:
      matchedAdmin?.displayName ??
      (previewStore.claimedAdmin?.email === email ? previewStore.claimedAdmin.displayName : null) ??
      email.split("@")[0] ??
      "Admin",
    provider: "preview",
    isAdmin: allowMatch,
  };
}

export async function requireVerifiedAdmin(): Promise<AdminActor> {
  const actor = await getCurrentActor();
  if (!actor) {
    throw new Error("Unauthorized: Please sign in to access the admin dashboard.");
  }
  if (!actor.isAdmin) {
    throw new Error(`Forbidden: ${actor.email} is signed in, but is not on the admin allowlist.`);
  }
  return actor;
}

export function getPreviewClaimState() {
  return {
    supabaseConfigured: isSupabaseConfiguredOnServer(),
    previewClaimed: previewStore.claimedAdmin !== null,
  };
}

export async function enterSamplePreviewAdminAccount() {
  if (isSupabaseConfiguredOnServer()) {
    throw new Error("Sample demo login is disabled once Supabase credentials are configured.");
  }
  const email = "demo@arthaprakriya.com";
  const displayName = "Sample Admin";
  if (!previewStore.adminUsers.some((u) => u.email.toLowerCase() === email)) {
    previewStore.adminUsers.unshift({
      email,
      displayName,
      role: "owner",
      createdAt: new Date().toISOString(),
    });
  }
  return {
    token: signPreviewToken(email),
    actor: { email, displayName, provider: "preview" as const, isAdmin: true },
  };
}

export async function claimPreviewAdminAccount(input: { email: string; password: string }) {
  if (isSupabaseConfiguredOnServer()) {
    throw new Error("Supabase is configured — sign in using Google or Supabase email/password.");
  }
  if (previewStore.claimedAdmin) {
    throw new Error("Preview admin account is already set up. Please sign in with your password.");
  }
  const email = input.email.trim().toLowerCase();
  const salt = crypto.randomBytes(16).toString("hex");
  const hashHex = crypto.scryptSync(input.password, salt, 64).toString("hex");
  const displayName = email.split("@")[0] ?? "Admin";

  previewStore.claimedAdmin = { email, salt, hashHex, displayName };
  if (!previewStore.adminUsers.some((u) => u.email === email)) {
    previewStore.adminUsers.unshift({
      email,
      displayName,
      role: "owner",
      createdAt: new Date().toISOString(),
    });
  }

  return {
    token: signPreviewToken(email),
    actor: { email, displayName, provider: "preview" as const, isAdmin: true },
  };
}

export async function loginPreviewAdminAccount(input: { email: string; password: string }) {
  if (isSupabaseConfiguredOnServer()) {
    throw new Error("Supabase is configured — sign in using Google or Supabase email/password.");
  }
  const claimed = previewStore.claimedAdmin;
  if (!claimed) {
    throw new Error("No preview admin password has been set up yet.");
  }
  const email = input.email.trim().toLowerCase();
  if (email !== claimed.email) {
    throw new Error("Invalid email or password.");
  }
  const computed = crypto.scryptSync(input.password, claimed.salt, 64);
  const expected = Buffer.from(claimed.hashHex, "hex");
  if (computed.length !== expected.length || !crypto.timingSafeEqual(computed, expected)) {
    throw new Error("Invalid email or password.");
  }
  const isAdmin =
    parseAllowlistedEmailsEnv().has(email) ||
    previewStore.adminUsers.some((u) => u.email.toLowerCase() === email);
  if (!isAdmin) {
    throw new Error("This account has been removed from the admin allowlist.");
  }
  return {
    token: signPreviewToken(email),
    actor: { email, displayName: claimed.displayName, provider: "preview" as const, isAdmin: true },
  };
}

function mapCollegeRow(
  row: CollegeDbRow,
  imagesByCollege: Map<string, AdminCollegeImageRecord[]>,
): AdminCollegeRecord {
  return {
    id: row.id,
    name: row.name,
    city: row.city,
    location: row.location,
    discipline: row.discipline,
    course: row.course,
    fee: row.fee,
    annualFeeLakhs: Number(row.annual_fee_lakhs),
    duration: row.duration,
    accreditation: row.accreditation,
    highlights: Array.isArray(row.highlights) ? row.highlights : [],
    overview: row.overview,
    defaultTag: row.default_tag,
    baseScore: Number(row.base_score),
    image: row.hero_image_url,
    website: row.website ?? "",
    isPublished: row.is_published,
    gallery: imagesByCollege.get(row.id) ?? [],
    updatedAt: row.updated_at,
  };
}

function mapScoringRow(row: ScoringConfigDbRow): ScoringConfig {
  return {
    disciplineMatchPts: Number(row.discipline_match_pts),
    cityMatchPts: Number(row.city_match_pts),
    budgetMatchPts: Number(row.budget_match_pts),
    priorityEachPts: Number(row.priority_each_pts),
    priorityMaxPts: Number(row.priority_max_pts),
    subjectMatchPts: Number(row.subject_match_pts),
    minScore: Number(row.min_score),
    maxScore: Number(row.max_score),
  };
}

async function fetchSupabaseCatalog(includeUnpublished: boolean): Promise<{
  colleges: AdminCollegeRecord[];
  questions: AdminQuizQuestionRecord[];
  scoringConfig: ScoringConfig;
  health: SupabaseHealthStatus;
}> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as unknown as DynamicSupabaseClient;

  const missingTables: string[] = [];

  const [collegesRes, imagesRes, questionsRes, scoringRes] = await Promise.all([
    db.from("colleges").select("*").order("name", { ascending: true }),
    db.from("college_images").select("*").order("sort_order", { ascending: true }),
    db.from("quiz_questions").select("*").order("step_order", { ascending: true }),
    db.from("scoring_config").select("*").eq("id", 1).maybeSingle(),
  ]);

  if (isMissingRelationError(collegesRes.error)) missingTables.push("colleges");
  if (isMissingRelationError(imagesRes.error)) missingTables.push("college_images");
  if (isMissingRelationError(questionsRes.error)) missingTables.push("quiz_questions");
  if (isMissingRelationError(scoringRes.error)) missingTables.push("scoring_config");

  const { data: buckets } = await supabaseAdmin.storage.listBuckets();
  const storageReady = Boolean(buckets?.some((bucket) => bucket.id === "college-media"));

  const tablesReady = missingTables.length === 0;
  const rawColleges = Array.isArray(collegesRes.data) ? (collegesRes.data as CollegeDbRow[]) : [];
  const rawImages = Array.isArray(imagesRes.data) ? (imagesRes.data as CollegeImageDbRow[]) : [];
  const rawQuestions = Array.isArray(questionsRes.data)
    ? (questionsRes.data as QuizQuestionDbRow[])
    : [];

  const imagesByCollege = new Map<string, AdminCollegeImageRecord[]>();
  for (const img of rawImages) {
    const list = imagesByCollege.get(img.college_id) ?? [];
    list.push({
      id: img.id,
      collegeId: img.college_id,
      imageUrl: img.image_url,
      storagePath: img.storage_path,
      label: img.label,
      caption: img.caption,
      sortOrder: img.sort_order,
    });
    imagesByCollege.set(img.college_id, list);
  }

  const hasLiveColleges = tablesReady && rawColleges.length > 0;
  const hasLiveQuestions = tablesReady && rawQuestions.length > 0;

  const mappedColleges = hasLiveColleges
    ? rawColleges
        .filter((row) => includeUnpublished || row.is_published)
        .map((row) => mapCollegeRow(row, imagesByCollege))
    : previewStore.colleges.filter((college) => includeUnpublished || college.isPublished);

  const mappedQuestions = hasLiveQuestions
    ? rawQuestions.map((row) => ({
        id: row.id,
        stepOrder: row.step_order,
        title: row.title,
        description: row.description,
        aside: row.aside,
        options: Array.isArray(row.options) ? row.options : [],
        images: Array.isArray(row.images) ? row.images : [],
        multi: row.is_multi,
      }))
    : previewStore.questions;

  const mappedScoring =
    tablesReady && scoringRes.data
      ? mapScoringRow(scoringRes.data as ScoringConfigDbRow)
      : previewStore.scoringConfig;

  return {
    colleges: mappedColleges,
    questions: mappedQuestions,
    scoringConfig: mappedScoring,
    health: {
      envConfigured: true,
      tablesReady,
      missingTables,
      storageReady,
      usingSeedFallback: !hasLiveColleges || !hasLiveQuestions,
    },
  };
}

export async function loadPublicCatalogData() {
  if (!isSupabaseConfiguredOnServer()) {
    return {
      colleges: previewStore.colleges.filter((college) => college.isPublished),
      questions: previewStore.questions,
      scoringConfig: previewStore.scoringConfig,
      source: "preview" as const,
    };
  }
  const result = await fetchSupabaseCatalog(false);
  return {
    colleges: result.colleges,
    questions: result.questions,
    scoringConfig: result.scoringConfig,
    source: result.health.usingSeedFallback ? ("preview" as const) : ("supabase" as const),
  };
}

export async function loadAdminDashboardData() {
  await requireVerifiedAdmin();

  if (!isSupabaseConfiguredOnServer()) {
    return {
      colleges: previewStore.colleges,
      questions: previewStore.questions,
      scoringConfig: previewStore.scoringConfig,
      adminUsers: previewStore.adminUsers,
      enquiries: listPreviewEnquiries(),
      health: {
        envConfigured: false,
        tablesReady: false,
        missingTables: [
          "colleges",
          "college_images",
          "quiz_questions",
          "scoring_config",
          "admin_users",
        ],
        storageReady: false,
        usingSeedFallback: true,
      } satisfies SupabaseHealthStatus,
    };
  }

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as unknown as DynamicSupabaseClient;
  const catalog = await fetchSupabaseCatalog(true);

  const [adminUsersRes, enquiriesRes] = await Promise.all([
    db.from("admin_users").select("*").order("created_at", { ascending: true }),
    supabaseAdmin.from("advisor_enquiries").select("*").order("created_at", { ascending: false }),
  ]);

  if (
    isMissingRelationError(adminUsersRes.error) &&
    !catalog.health.missingTables.includes("admin_users")
  ) {
    catalog.health.missingTables.push("admin_users");
    catalog.health.tablesReady = false;
  }

  const adminUsers: AdminUserRecord[] = Array.isArray(adminUsersRes.data)
    ? (adminUsersRes.data as AdminUserDbRow[]).map((row) => ({
        email: row.email,
        displayName: row.display_name,
        role: row.role,
        createdAt: row.created_at,
      }))
    : previewStore.adminUsers;

  const enquiries: AdminEnquiryRecord[] = Array.isArray(enquiriesRes.data)
    ? enquiriesRes.data.map((row) => ({
        id: row.id,
        name: row.name,
        phone: row.phone,
        email: row.email,
        interest: row.interest,
        message: row.message,
        college: row.college,
        quizAnswers:
          row.quiz_answers &&
          typeof row.quiz_answers === "object" &&
          !Array.isArray(row.quiz_answers)
            ? (row.quiz_answers as Record<string, string>)
            : null,
        createdAt: row.created_at,
      }))
    : [];

  return {
    colleges: catalog.colleges,
    questions: catalog.questions,
    scoringConfig: catalog.scoringConfig,
    adminUsers,
    enquiries,
    health: catalog.health,
  };
}

export async function seedDefaultCatalogToSupabase() {
  const actor = await requireVerifiedAdmin();
  if (!isSupabaseConfiguredOnServer()) {
    return { ok: true as const, seededColleges: previewStore.colleges.length };
  }
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as unknown as DynamicSupabaseClient;

  const collegeRows = previewStore.colleges.map((college) => ({
    id: college.id,
    name: college.name,
    city: college.city,
    location: college.location,
    discipline: college.discipline,
    course: college.course,
    fee: college.fee,
    annual_fee_lakhs: college.annualFeeLakhs,
    duration: college.duration,
    accreditation: college.accreditation,
    highlights: college.highlights,
    overview: college.overview,
    default_tag: college.defaultTag,
    base_score: college.baseScore,
    hero_image_url: college.image,
    website: college.website,
    is_published: college.isPublished,
  }));

  const { error: collegeError } = await db
    .from("colleges")
    .upsert(collegeRows, { onConflict: "id" });
  if (collegeError) {
    throw new Error(`Could not seed colleges: ${collegeError.message}`);
  }

  for (const college of previewStore.colleges) {
    const { data: existingImgs } = await db
      .from("college_images")
      .select("id")
      .eq("college_id", college.id);
    if (!Array.isArray(existingImgs) || existingImgs.length === 0) {
      const imageRows = college.gallery.map((photo, index) => ({
        college_id: college.id,
        image_url: photo.imageUrl,
        storage_path: null,
        label: photo.label,
        caption: photo.caption,
        sort_order: index,
      }));
      await db.from("college_images").insert(imageRows);
    }
  }

  const questionRows = previewStore.questions.map((question) => ({
    id: question.id,
    step_order: question.stepOrder,
    title: question.title,
    description: question.description,
    aside: question.aside,
    options: question.options,
    images: question.images,
    is_multi: question.multi,
  }));
  const { error: qErr } = await db
    .from("quiz_questions")
    .upsert(questionRows, { onConflict: "id" });
  if (qErr) {
    throw new Error(`Could not seed quiz questions: ${qErr.message}`);
  }

  await db.from("scoring_config").upsert(
    {
      id: 1,
      discipline_match_pts: previewStore.scoringConfig.disciplineMatchPts,
      city_match_pts: previewStore.scoringConfig.cityMatchPts,
      budget_match_pts: previewStore.scoringConfig.budgetMatchPts,
      priority_each_pts: previewStore.scoringConfig.priorityEachPts,
      priority_max_pts: previewStore.scoringConfig.priorityMaxPts,
      subject_match_pts: previewStore.scoringConfig.subjectMatchPts,
      min_score: previewStore.scoringConfig.minScore,
      max_score: previewStore.scoringConfig.maxScore,
    },
    { onConflict: "id" },
  );

  await db.from("admin_users").upsert(
    {
      email: actor.email,
      display_name: actor.displayName,
      role: "owner",
    },
    { onConflict: "email" },
  );

  return { ok: true as const, seededColleges: collegeRows.length };
}

export async function upsertAdminCollege(input: Omit<AdminCollegeRecord, "gallery" | "updatedAt">) {
  await requireVerifiedAdmin();

  if (!isSupabaseConfiguredOnServer()) {
    const existingIndex = previewStore.colleges.findIndex((c) => c.id === input.id);
    if (existingIndex >= 0) {
      const existing = previewStore.colleges[existingIndex]!;
      previewStore.colleges[existingIndex] = {
        ...input,
        gallery: existing.gallery,
        updatedAt: new Date().toISOString(),
      };
    } else {
      previewStore.colleges.push({
        ...input,
        gallery: [],
        updatedAt: new Date().toISOString(),
      });
    }
    return { ok: true as const };
  }

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as unknown as DynamicSupabaseClient;
  const { error } = await db.from("colleges").upsert(
    {
      id: input.id,
      name: input.name,
      city: input.city,
      location: input.location,
      discipline: input.discipline,
      course: input.course,
      fee: input.fee,
      annual_fee_lakhs: input.annualFeeLakhs,
      duration: input.duration,
      accreditation: input.accreditation,
      highlights: input.highlights,
      overview: input.overview,
      default_tag: input.defaultTag,
      base_score: input.baseScore,
      hero_image_url: input.image,
      website: input.website,
      is_published: input.isPublished,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "id" },
  );
  if (error) {
    throw new Error(`Unable to save college: ${error.message}`);
  }
  return { ok: true as const };
}

export async function deleteAdminCollege(id: string) {
  await requireVerifiedAdmin();

  if (!isSupabaseConfiguredOnServer()) {
    previewStore.colleges = previewStore.colleges.filter((college) => college.id !== id);
    return { ok: true as const };
  }

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as unknown as DynamicSupabaseClient;
  const { error } = await db.from("colleges").delete().eq("id", id);
  if (error) {
    throw new Error(`Unable to delete college: ${error.message}`);
  }
  return { ok: true as const };
}

export async function uploadCollegeMediaAsset(input: {
  collegeId: string;
  fileName: string;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  base64Data: string;
}) {
  await requireVerifiedAdmin();

  const cleanBase64 = input.base64Data.replace(/^data:image\/[a-z]+;base64,/i, "");
  const bytes = Buffer.from(cleanBase64, "base64");
  if (bytes.byteLength === 0 || bytes.byteLength > MAX_UPLOAD_BYTES) {
    throw new Error("Image size must be between 1 byte and 5 MB.");
  }

  if (!isSupabaseConfiguredOnServer()) {
    const mediaId = savePreviewMedia(bytes, input.mimeType);
    return {
      imageUrl: `/api/preview-media/${mediaId}`,
      storagePath: `preview/${mediaId}`,
    };
  }

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const safeName =
    input.fileName
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "campus-photo";
  const ext =
    input.mimeType === "image/png" ? "png" : input.mimeType === "image/webp" ? "webp" : "jpg";
  const storagePath = `colleges/${input.collegeId}/${Date.now()}-${safeName.replace(/\.[a-z0-9]+$/i, "")}.${ext}`;

  const { error } = await supabaseAdmin.storage
    .from("college-media")
    .upload(storagePath, bytes, { contentType: input.mimeType, upsert: false });

  if (error) {
    throw new Error(`Storage upload failed: ${error.message}`);
  }

  const { data } = supabaseAdmin.storage.from("college-media").getPublicUrl(storagePath);
  return {
    imageUrl: data.publicUrl,
    storagePath,
  };
}

export async function saveAdminCollegeImage(input: {
  id?: string | undefined;
  collegeId: string;
  imageUrl: string;
  storagePath?: string | null | undefined;
  label: string;
  caption: string;
  sortOrder: number;
}) {
  await requireVerifiedAdmin();

  if (!isSupabaseConfiguredOnServer()) {
    const college = previewStore.colleges.find((item) => item.id === input.collegeId);
    if (!college) throw new Error("College not found.");
    if (input.id) {
      const idx = college.gallery.findIndex((photo) => photo.id === input.id);
      if (idx >= 0) {
        college.gallery[idx] = {
          id: input.id,
          collegeId: input.collegeId,
          imageUrl: input.imageUrl,
          storagePath: input.storagePath ?? null,
          label: input.label,
          caption: input.caption,
          sortOrder: input.sortOrder,
        };
      }
    } else {
      college.gallery.push({
        id: crypto.randomUUID(),
        collegeId: input.collegeId,
        imageUrl: input.imageUrl,
        storagePath: input.storagePath ?? null,
        label: input.label,
        caption: input.caption,
        sortOrder: input.sortOrder,
      });
    }
    college.gallery.sort((a, b) => a.sortOrder - b.sortOrder);
    return { ok: true as const };
  }

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as unknown as DynamicSupabaseClient;
  const payload = {
    ...(input.id ? { id: input.id } : {}),
    college_id: input.collegeId,
    image_url: input.imageUrl,
    storage_path: input.storagePath ?? null,
    label: input.label,
    caption: input.caption,
    sort_order: input.sortOrder,
  };

  const { error } = input.id
    ? await db.from("college_images").update(payload).eq("id", input.id)
    : await db.from("college_images").insert(payload);

  if (error) {
    throw new Error(`Could not save gallery image: ${error.message}`);
  }
  return { ok: true as const };
}

export async function deleteAdminCollegeImage(input: {
  id: string;
  collegeId: string;
  storagePath?: string | null | undefined;
}) {
  await requireVerifiedAdmin();

  if (!isSupabaseConfiguredOnServer()) {
    const college = previewStore.colleges.find((item) => item.id === input.collegeId);
    if (college) {
      college.gallery = college.gallery
        .filter((photo) => photo.id !== input.id)
        .map((photo, index) => ({ ...photo, sortOrder: index }));
    }
    return { ok: true as const };
  }

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as unknown as DynamicSupabaseClient;
  const { error } = await db.from("college_images").delete().eq("id", input.id);
  if (error) {
    throw new Error(`Could not remove gallery image: ${error.message}`);
  }
  if (input.storagePath && input.storagePath.startsWith("colleges/")) {
    await supabaseAdmin.storage.from("college-media").remove([input.storagePath]);
  }
  return { ok: true as const };
}

export async function reorderAdminCollegeImages(input: {
  collegeId: string;
  orderedIds: string[];
}) {
  await requireVerifiedAdmin();

  if (!isSupabaseConfiguredOnServer()) {
    const college = previewStore.colleges.find((item) => item.id === input.collegeId);
    if (college) {
      const orderMap = new Map(input.orderedIds.map((id, idx) => [id, idx]));
      college.gallery = [...college.gallery]
        .sort((a, b) => (orderMap.get(a.id) ?? 999) - (orderMap.get(b.id) ?? 999))
        .map((photo, idx) => ({ ...photo, sortOrder: idx }));
    }
    return { ok: true as const };
  }

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as unknown as DynamicSupabaseClient;
  await Promise.all(
    input.orderedIds.map((id, idx) =>
      db.from("college_images").update({ sort_order: idx }).eq("id", id),
    ),
  );
  return { ok: true as const };
}

export async function upsertAdminQuizQuestion(input: AdminQuizQuestionRecord) {
  await requireVerifiedAdmin();

  if (!isSupabaseConfiguredOnServer()) {
    const idx = previewStore.questions.findIndex((q) => q.id === input.id);
    if (idx >= 0) {
      previewStore.questions[idx] = input;
    } else {
      previewStore.questions.push(input);
    }
    previewStore.questions.sort((a, b) => a.stepOrder - b.stepOrder);
    return { ok: true as const };
  }

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as unknown as DynamicSupabaseClient;
  const { error } = await db.from("quiz_questions").upsert(
    {
      id: input.id,
      step_order: input.stepOrder,
      title: input.title,
      description: input.description,
      aside: input.aside,
      options: input.options,
      images: input.images,
      is_multi: input.multi,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "id" },
  );
  if (error) {
    throw new Error(`Could not save quiz question: ${error.message}`);
  }
  return { ok: true as const };
}

export async function deleteAdminQuizQuestion(id: string) {
  await requireVerifiedAdmin();

  if (!isSupabaseConfiguredOnServer()) {
    previewStore.questions = previewStore.questions
      .filter((q) => q.id !== id)
      .map((q, index) => ({ ...q, stepOrder: index + 1 }));
    return { ok: true as const };
  }

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as unknown as DynamicSupabaseClient;
  const { error } = await db.from("quiz_questions").delete().eq("id", id);
  if (error) {
    throw new Error(`Could not delete quiz question: ${error.message}`);
  }
  return { ok: true as const };
}

export async function reorderAdminQuizQuestions(orderedIds: string[]) {
  await requireVerifiedAdmin();

  if (!isSupabaseConfiguredOnServer()) {
    const orderMap = new Map(orderedIds.map((id, idx) => [id, idx + 1]));
    previewStore.questions = [...previewStore.questions]
      .sort((a, b) => (orderMap.get(a.id) ?? 999) - (orderMap.get(b.id) ?? 999))
      .map((q, idx) => ({ ...q, stepOrder: idx + 1 }));
    return { ok: true as const };
  }

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as unknown as DynamicSupabaseClient;
  await Promise.all(
    orderedIds.map((id, idx) =>
      db
        .from("quiz_questions")
        .update({ step_order: idx + 1 })
        .eq("id", id),
    ),
  );
  return { ok: true as const };
}

export async function saveAdminScoringConfig(input: ScoringConfig) {
  await requireVerifiedAdmin();

  if (!isSupabaseConfiguredOnServer()) {
    previewStore.scoringConfig = { ...input };
    return { ok: true as const };
  }

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as unknown as DynamicSupabaseClient;
  const { error } = await db.from("scoring_config").upsert(
    {
      id: 1,
      discipline_match_pts: input.disciplineMatchPts,
      city_match_pts: input.cityMatchPts,
      budget_match_pts: input.budgetMatchPts,
      priority_each_pts: input.priorityEachPts,
      priority_max_pts: input.priorityMaxPts,
      subject_match_pts: input.subjectMatchPts,
      min_score: input.minScore,
      max_score: input.maxScore,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "id" },
  );
  if (error) {
    throw new Error(`Could not save scoring configuration: ${error.message}`);
  }
  return { ok: true as const };
}

export async function addAdminAllowlistUser(input: {
  email: string;
  displayName: string;
  role: "owner" | "editor";
}) {
  await requireVerifiedAdmin();
  const normalized = input.email.trim().toLowerCase();

  if (!isSupabaseConfiguredOnServer()) {
    const existingIdx = previewStore.adminUsers.findIndex((u) => u.email === normalized);
    const nextUser: AdminUserRecord = {
      email: normalized,
      displayName: input.displayName.trim(),
      role: input.role,
      createdAt: new Date().toISOString(),
    };
    if (existingIdx >= 0) {
      previewStore.adminUsers[existingIdx] = nextUser;
    } else {
      previewStore.adminUsers.push(nextUser);
    }
    return { ok: true as const };
  }

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as unknown as DynamicSupabaseClient;
  const { error } = await db.from("admin_users").upsert(
    {
      email: normalized,
      display_name: input.displayName.trim(),
      role: input.role,
    },
    { onConflict: "email" },
  );
  if (error) {
    throw new Error(`Could not save allowlisted admin: ${error.message}`);
  }
  return { ok: true as const };
}

export async function removeAdminAllowlistUser(email: string) {
  const actor = await requireVerifiedAdmin();
  const normalized = email.trim().toLowerCase();
  if (actor.email === normalized) {
    throw new Error("You cannot remove your own currently signed-in admin account.");
  }

  if (!isSupabaseConfiguredOnServer()) {
    previewStore.adminUsers = previewStore.adminUsers.filter((u) => u.email !== normalized);
    return { ok: true as const };
  }

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as unknown as DynamicSupabaseClient;
  const { error } = await db.from("admin_users").delete().eq("email", normalized);
  if (error) {
    throw new Error(`Could not remove admin user: ${error.message}`);
  }
  return { ok: true as const };
}

export async function deleteAdminEnquiry(id: string) {
  await requireVerifiedAdmin();

  if (!isSupabaseConfiguredOnServer()) {
    removePreviewEnquiry(id);
    return { ok: true as const };
  }

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.from("advisor_enquiries").delete().eq("id", id);
  if (error) {
    throw new Error(`Could not delete enquiry: ${error.message}`);
  }
  return { ok: true as const };
}
