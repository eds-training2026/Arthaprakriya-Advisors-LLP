import * as Dialog from "@radix-ui/react-dialog";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Building2,
  Check,
  Copy,
  Database,
  ExternalLink,
  HelpCircle,
  Images,
  Inbox,
  LogOut,
  Menu,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";

import { ButterflyMark } from "@/components/butterfly-mark";
import { setMemoryAdminToken } from "@/lib/admin-memory-token";
import {
  DEFAULT_SCORING_CONFIG,
  SUPABASE_SETUP_SQL,
  adminUserInputSchema,
  collegeImageInputSchema,
  collegeInputSchema,
  quizQuestionInputSchema,
  scoringConfigSchema,
  type AdminCollegeImageRecord,
  type AdminCollegeRecord,
  type AdminEnquiryRecord,
  type AdminQuizQuestionRecord,
  type ScoringConfig,
} from "@/lib/admin-schema";
import {
  addAdminUser,
  deleteCollege,
  deleteCollegeImage,
  deleteEnquiry,
  deleteQuizQuestion,
  getAdminAuthStatus,
  getAdminDashboardData,
  removeAdminUser,
  reorderCollegeImages,
  reorderQuizQuestions,
  saveCollegeImage,
  saveScoringConfig,
  seedSupabaseCatalog,
  uploadCollegeImage,
  upsertCollege,
  upsertQuizQuestion,
} from "@/lib/catalog.functions";
import { presetCollegeImages, scoreAllColleges, type CollegeProfile } from "@/lib/colleges";

type AdminSection = "colleges" | "images" | "questions" | "scoring" | "enquiries" | "access";

const SECTION_LABELS: Record<AdminSection, string> = {
  colleges: "Colleges",
  images: "Specific Images",
  questions: "Quiz Questions",
  scoring: "Scoring & Simulator",
  enquiries: "Advisor Enquiries",
  access: "Access & Supabase",
};

const DISCIPLINE_OPTIONS = [
  "Engineering & Technology",
  "Business & Management",
  "Medicine & Healthcare",
  "Design & Creative Arts",
  "Law & Public Policy",
  "Arts & Humanities",
];

const HIGHLIGHT_OPTIONS = [
  "Academic reputation",
  "Affordable fees",
  "Career opportunities",
  "Campus life",
  "Location & commute",
  "Scholarships & aid",
];

const hasSupabaseClientEnv = Boolean(
  import.meta.env["VITE_SUPABASE_URL"] && import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"],
);

function slugifyCollegeName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Could not read selected file."));
    };
    reader.onerror = () => reject(new Error("Failed to read selected file."));
    reader.readAsDataURL(file);
  });
}

function emptyCollegeDraft(): AdminCollegeRecord {
  return {
    id: "",
    name: "",
    city: "",
    location: "",
    discipline: DISCIPLINE_OPTIONS[0] ?? "Engineering & Technology",
    course: "",
    fee: "₹3.0L / year",
    annualFeeLakhs: 3,
    duration: "4 years · Full-time",
    accreditation: "UGC Recognised",
    highlights: ["Career opportunities"],
    overview: "",
    defaultTag: "Strong course fit",
    baseScore: 75,
    image: presetCollegeImages[0]?.src ?? "",
    website: "",
    isPublished: true,
    gallery: [],
  };
}

export function AdminDashboardView() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const fetchAuthStatus = useServerFn(getAdminAuthStatus);
  const fetchDashboard = useServerFn(getAdminDashboardData);
  const runSeed = useServerFn(seedSupabaseCatalog);
  const runUpsertCollege = useServerFn(upsertCollege);
  const runDeleteCollege = useServerFn(deleteCollege);
  const runUploadImage = useServerFn(uploadCollegeImage);
  const runSaveGalleryImage = useServerFn(saveCollegeImage);
  const runDeleteGalleryImage = useServerFn(deleteCollegeImage);
  const runReorderGalleryImages = useServerFn(reorderCollegeImages);
  const runUpsertQuestion = useServerFn(upsertQuizQuestion);
  const runDeleteQuestion = useServerFn(deleteQuizQuestion);
  const runReorderQuestions = useServerFn(reorderQuizQuestions);
  const runSaveScoring = useServerFn(saveScoringConfig);
  const runAddAdmin = useServerFn(addAdminUser);
  const runRemoveAdmin = useServerFn(removeAdminUser);
  const runDeleteEnquiry = useServerFn(deleteEnquiry);

  const [section, setSection] = useState<AdminSection>("colleges");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [bannerNotice, setBannerNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(
    null,
  );

  // Colleges tab state
  const [collegeSearch, setCollegeSearch] = useState("");
  const [collegeDisciplineFilter, setCollegeDisciplineFilter] = useState("All disciplines");
  const [collegeStatusFilter, setCollegeStatusFilter] = useState<"all" | "published" | "draft">(
    "all",
  );
  const [editingCollege, setEditingCollege] = useState<AdminCollegeRecord | null>(null);
  const [isNewCollege, setIsNewCollege] = useState(false);
  const [collegeError, setCollegeError] = useState<string | null>(null);
  const [savingCollege, setSavingCollege] = useState(false);
  const [uploadingHero, setUploadingHero] = useState(false);
  const [deleteCollegeTarget, setDeleteCollegeTarget] = useState<AdminCollegeRecord | null>(null);

  // Specific images tab state
  const [selectedImageCollegeId, setSelectedImageCollegeId] = useState<string>("");
  const [newGalleryUrl, setNewGalleryUrl] = useState("");
  const [newGalleryStoragePath, setNewGalleryStoragePath] = useState<string | null>(null);
  const [newGalleryLabel, setNewGalleryLabel] = useState("");
  const [newGalleryCaption, setNewGalleryCaption] = useState("");
  const [uploadingGalleryFile, setUploadingGalleryFile] = useState(false);
  const [editingGalleryPhoto, setEditingGalleryPhoto] = useState<AdminCollegeImageRecord | null>(
    null,
  );
  const [deleteGalleryTarget, setDeleteGalleryTarget] = useState<AdminCollegeImageRecord | null>(
    null,
  );
  const [heroUrlDraft, setHeroUrlDraft] = useState("");

  // Quiz questions tab state
  const [editingQuestion, setEditingQuestion] = useState<AdminQuizQuestionRecord | null>(null);
  const [questionError, setQuestionError] = useState<string | null>(null);
  const [savingQuestion, setSavingQuestion] = useState(false);
  const [deleteQuestionTarget, setDeleteQuestionTarget] = useState<AdminQuizQuestionRecord | null>(
    null,
  );
  const [newOptionInput, setNewOptionInput] = useState("");
  const [newSideImageInput, setNewSideImageInput] = useState("");

  // Scoring & simulator state
  const [scoringDraft, setScoringDraft] = useState<ScoringConfig>(DEFAULT_SCORING_CONFIG);
  const [scoringError, setScoringError] = useState<string | null>(null);
  const [savingScoring, setSavingScoring] = useState(false);
  const [simField, setSimField] = useState("Engineering & Technology");
  const [simCity, setSimCity] = useState("Bengaluru");
  const [simBudget, setSimBudget] = useState("₹2–5 lakh");
  const [simPriorities, setSimPriorities] = useState<string[]>(["Career opportunities"]);
  const [simSubject, setSimSubject] = useState("");

  // Enquiries tab state
  const [enquirySearch, setEnquirySearch] = useState("");
  const [enquiryFilter, setEnquiryFilter] = useState("All areas");
  const [selectedEnquiry, setSelectedEnquiry] = useState<AdminEnquiryRecord | null>(null);
  const [deleteEnquiryTarget, setDeleteEnquiryTarget] = useState<AdminEnquiryRecord | null>(null);

  // Access & setup tab state
  const [newAdminEmail, setNewAdminEmail] = useState("");
  const [newAdminName, setNewAdminName] = useState("");
  const [newAdminRole, setNewAdminRole] = useState<"owner" | "editor">("editor");
  const [adminAccessError, setAdminAccessError] = useState<string | null>(null);
  const [copiedSql, setCopiedSql] = useState(false);

  const { data: authStatus, isLoading: authLoading } = useQuery({
    queryKey: ["admin-auth-status"],
    queryFn: () => fetchAuthStatus(),
  });

  useEffect(() => {
    if (!authLoading && !authStatus?.actor?.isAdmin) {
      void navigate({ to: "/admin/login" });
    }
  }, [authLoading, authStatus, navigate]);

  const {
    data: dashboardData,
    isLoading: dashboardLoading,
    error: dashboardError,
  } = useQuery({
    queryKey: ["admin-dashboard"],
    queryFn: () => fetchDashboard(),
    enabled: Boolean(authStatus?.actor?.isAdmin),
  });

  useEffect(() => {
    if (dashboardData?.scoringConfig) {
      setScoringDraft(dashboardData.scoringConfig);
    }
  }, [dashboardData?.scoringConfig]);

  useEffect(() => {
    const firstId = dashboardData?.colleges[0]?.id;
    if (!firstId) return;
    if (
      !selectedImageCollegeId ||
      !dashboardData.colleges.some((college) => college.id === selectedImageCollegeId)
    ) {
      setSelectedImageCollegeId(firstId);
    }
  }, [dashboardData?.colleges, selectedImageCollegeId]);

  const selectedImageCollege = useMemo(
    () => dashboardData?.colleges.find((college) => college.id === selectedImageCollegeId) ?? null,
    [dashboardData?.colleges, selectedImageCollegeId],
  );

  useEffect(() => {
    if (selectedImageCollege) {
      setHeroUrlDraft(selectedImageCollege.image);
    }
  }, [selectedImageCollege]);

  const showNotice = (kind: "ok" | "err", text: string) => {
    setBannerNotice({ kind, text });
    window.setTimeout(() => {
      setBannerNotice((current) => (current?.text === text ? null : current));
    }, 4500);
  };

  const refreshAllData = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] }),
      queryClient.invalidateQueries({ queryKey: ["public-catalog"] }),
    ]);
  };

  const handleSignOut = async () => {
    setMemoryAdminToken(null);
    if (hasSupabaseClientEnv) {
      const { supabase } = await import("@/integrations/supabase/client");
      await supabase.auth.signOut();
    }
    await queryClient.invalidateQueries({ queryKey: ["admin-auth-status"] });
    await navigate({ to: "/admin/login" });
  };

  const handleSeedDefaults = async () => {
    try {
      const res = await runSeed();
      await refreshAllData();
      showNotice(
        "ok",
        `Seeded ${res.seededColleges} colleges, quiz questions, and scoring rules into Supabase.`,
      );
    } catch (err) {
      showNotice("err", err instanceof Error ? err.message : "Could not seed Supabase.");
    }
  };

  // ---- College CRUD handlers ----
  const openCreateCollege = () => {
    setIsNewCollege(true);
    setCollegeError(null);
    setEditingCollege(emptyCollegeDraft());
  };

  const openEditCollege = (college: AdminCollegeRecord) => {
    setIsNewCollege(false);
    setCollegeError(null);
    setEditingCollege({ ...college, highlights: [...college.highlights] });
  };

  const handleSaveCollege = async (event: FormEvent) => {
    event.preventDefault();
    if (!editingCollege) return;
    setCollegeError(null);

    const parsed = collegeInputSchema.safeParse(editingCollege);
    if (!parsed.success) {
      setCollegeError(parsed.error.issues[0]?.message ?? "Please review the college fields.");
      return;
    }

    setSavingCollege(true);
    try {
      await runUpsertCollege({ data: parsed.data });
      await refreshAllData();
      setEditingCollege(null);
      showNotice("ok", `Saved ${parsed.data.name}.`);
    } catch (err) {
      setCollegeError(err instanceof Error ? err.message : "Unable to save college.");
    } finally {
      setSavingCollege(false);
    }
  };

  const handleHeroFileUploadInModal = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !editingCollege) return;
    const validMime =
      file.type === "image/jpeg" || file.type === "image/png" || file.type === "image/webp"
        ? file.type
        : null;
    if (!validMime) {
      setCollegeError("Only JPG, PNG, or WEBP images are supported.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setCollegeError("Image must be 5 MB or smaller.");
      return;
    }
    setUploadingHero(true);
    setCollegeError(null);
    try {
      const base64Data = await readFileAsBase64(file);
      const uploaded = await runUploadImage({
        data: {
          collegeId:
            editingCollege.id || slugifyCollegeName(editingCollege.name) || "draft-college",
          fileName: file.name,
          mimeType: validMime,
          base64Data,
        },
      });
      setEditingCollege((prev) => (prev ? { ...prev, image: uploaded.imageUrl } : prev));
    } catch (err) {
      setCollegeError(err instanceof Error ? err.message : "Image upload failed.");
    } finally {
      setUploadingHero(false);
    }
  };

  const confirmDeleteCollege = async () => {
    if (!deleteCollegeTarget) return;
    try {
      await runDeleteCollege({ data: { id: deleteCollegeTarget.id } });
      await refreshAllData();
      showNotice("ok", `Deleted ${deleteCollegeTarget.name}.`);
      setDeleteCollegeTarget(null);
    } catch (err) {
      showNotice("err", err instanceof Error ? err.message : "Unable to delete college.");
    }
  };

  // ---- Specific Images handlers ----
  const handleUploadHeroForSelectedCollege = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !selectedImageCollege) return;
    const validMime =
      file.type === "image/jpeg" || file.type === "image/png" || file.type === "image/webp"
        ? file.type
        : null;
    if (!validMime || file.size > 5 * 1024 * 1024) {
      showNotice("err", "Choose a JPG, PNG, or WEBP image up to 5 MB.");
      return;
    }
    setUploadingHero(true);
    try {
      const base64Data = await readFileAsBase64(file);
      const uploaded = await runUploadImage({
        data: {
          collegeId: selectedImageCollege.id,
          fileName: file.name,
          mimeType: validMime,
          base64Data,
        },
      });
      await runUpsertCollege({
        data: {
          ...selectedImageCollege,
          image: uploaded.imageUrl,
        },
      });
      await refreshAllData();
      showNotice("ok", `Updated hero photo for ${selectedImageCollege.name}.`);
    } catch (err) {
      showNotice("err", err instanceof Error ? err.message : "Hero image upload failed.");
    } finally {
      setUploadingHero(false);
    }
  };

  const handleApplyHeroUrl = async (urlToApply: string) => {
    if (!selectedImageCollege) return;
    try {
      const parsed = collegeInputSchema.parse({
        ...selectedImageCollege,
        image: urlToApply,
      });
      await runUpsertCollege({ data: parsed });
      await refreshAllData();
      showNotice("ok", `Updated hero photo for ${selectedImageCollege.name}.`);
    } catch (err) {
      showNotice("err", err instanceof Error ? err.message : "Enter a valid image URL.");
    }
  };

  const handleUploadGalleryFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !selectedImageCollege) return;
    const validMime =
      file.type === "image/jpeg" || file.type === "image/png" || file.type === "image/webp"
        ? file.type
        : null;
    if (!validMime || file.size > 5 * 1024 * 1024) {
      showNotice("err", "Choose a JPG, PNG, or WEBP image up to 5 MB.");
      return;
    }
    setUploadingGalleryFile(true);
    try {
      const base64Data = await readFileAsBase64(file);
      const uploaded = await runUploadImage({
        data: {
          collegeId: selectedImageCollege.id,
          fileName: file.name,
          mimeType: validMime,
          base64Data,
        },
      });
      setNewGalleryUrl(uploaded.imageUrl);
      setNewGalleryStoragePath(uploaded.storagePath);
      if (!newGalleryLabel) {
        setNewGalleryLabel(file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "));
      }
      showNotice("ok", "Photo uploaded. Add label and caption below, then click Add to gallery.");
    } catch (err) {
      showNotice("err", err instanceof Error ? err.message : "Gallery upload failed.");
    } finally {
      setUploadingGalleryFile(false);
    }
  };

  const handleAddGalleryPhoto = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedImageCollege) return;
    const parsed = collegeImageInputSchema.safeParse({
      collegeId: selectedImageCollege.id,
      imageUrl: newGalleryUrl,
      storagePath: newGalleryStoragePath,
      label: newGalleryLabel,
      caption: newGalleryCaption,
      sortOrder: selectedImageCollege.gallery.length,
    });
    if (!parsed.success) {
      showNotice(
        "err",
        parsed.error.issues[0]?.message ?? "Provide image URL, label, and caption.",
      );
      return;
    }
    try {
      await runSaveGalleryImage({ data: parsed.data });
      await refreshAllData();
      setNewGalleryUrl("");
      setNewGalleryStoragePath(null);
      setNewGalleryLabel("");
      setNewGalleryCaption("");
      showNotice("ok", `Added gallery photo to ${selectedImageCollege.name}.`);
    } catch (err) {
      showNotice("err", err instanceof Error ? err.message : "Could not add gallery photo.");
    }
  };

  const handleSaveEditedGalleryPhoto = async (event: FormEvent) => {
    event.preventDefault();
    if (!editingGalleryPhoto) return;
    const parsed = collegeImageInputSchema.safeParse(editingGalleryPhoto);
    if (!parsed.success) {
      showNotice("err", parsed.error.issues[0]?.message ?? "Invalid gallery photo fields.");
      return;
    }
    try {
      await runSaveGalleryImage({ data: parsed.data });
      await refreshAllData();
      setEditingGalleryPhoto(null);
      showNotice("ok", "Updated photo details.");
    } catch (err) {
      showNotice("err", err instanceof Error ? err.message : "Could not update photo.");
    }
  };

  const handleMoveGalleryPhoto = async (index: number, direction: -1 | 1) => {
    if (!selectedImageCollege) return;
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= selectedImageCollege.gallery.length) return;
    const copy = [...selectedImageCollege.gallery];
    const [moved] = copy.splice(index, 1);
    if (!moved) return;
    copy.splice(targetIndex, 0, moved);
    try {
      await runReorderGalleryImages({
        data: {
          collegeId: selectedImageCollege.id,
          orderedIds: copy.map((photo) => photo.id),
        },
      });
      await refreshAllData();
    } catch (err) {
      showNotice("err", err instanceof Error ? err.message : "Could not reorder gallery photos.");
    }
  };

  const confirmDeleteGalleryPhoto = async () => {
    if (!deleteGalleryTarget) return;
    try {
      await runDeleteGalleryImage({
        data: {
          id: deleteGalleryTarget.id,
          collegeId: deleteGalleryTarget.collegeId,
          storagePath: deleteGalleryTarget.storagePath,
        },
      });
      await refreshAllData();
      setDeleteGalleryTarget(null);
      showNotice("ok", "Removed photo from campus gallery.");
    } catch (err) {
      showNotice("err", err instanceof Error ? err.message : "Could not remove photo.");
    }
  };

  // ---- Quiz Question CRUD handlers ----
  const openCreateQuestion = () => {
    const nextStep = (dashboardData?.questions.length ?? 0) + 1;
    setQuestionError(null);
    setNewOptionInput("");
    setNewSideImageInput("");
    setEditingQuestion({
      id: `step-${Date.now().toString(36)}`,
      stepOrder: nextStep,
      title: "",
      description: "",
      aside: "",
      options: ["Option A", "Option B"],
      images: [presetCollegeImages[0]?.src ?? ""],
      multi: false,
    });
  };

  const openEditQuestion = (question: AdminQuizQuestionRecord) => {
    setQuestionError(null);
    setNewOptionInput("");
    setNewSideImageInput("");
    setEditingQuestion({
      ...question,
      options: [...question.options],
      images: [...question.images],
    });
  };

  const handleSaveQuestion = async (event: FormEvent) => {
    event.preventDefault();
    if (!editingQuestion) return;
    setQuestionError(null);
    const parsed = quizQuestionInputSchema.safeParse(editingQuestion);
    if (!parsed.success) {
      setQuestionError(parsed.error.issues[0]?.message ?? "Check question fields.");
      return;
    }
    setSavingQuestion(true);
    try {
      await runUpsertQuestion({ data: parsed.data });
      await refreshAllData();
      setEditingQuestion(null);
      showNotice("ok", `Saved question: "${parsed.data.title}".`);
    } catch (err) {
      setQuestionError(err instanceof Error ? err.message : "Could not save question.");
    } finally {
      setSavingQuestion(false);
    }
  };

  const handleMoveQuestion = async (index: number, direction: -1 | 1) => {
    if (!dashboardData) return;
    const target = index + direction;
    if (target < 0 || target >= dashboardData.questions.length) return;
    const ordered = [...dashboardData.questions];
    const [moved] = ordered.splice(index, 1);
    if (!moved) return;
    ordered.splice(target, 0, moved);
    try {
      await runReorderQuestions({ data: { orderedIds: ordered.map((item) => item.id) } });
      await refreshAllData();
    } catch (err) {
      showNotice("err", err instanceof Error ? err.message : "Could not reorder questions.");
    }
  };

  const confirmDeleteQuestion = async () => {
    if (!deleteQuestionTarget) return;
    try {
      await runDeleteQuestion({ data: { id: deleteQuestionTarget.id } });
      await refreshAllData();
      setDeleteQuestionTarget(null);
      showNotice("ok", "Deleted quiz question.");
    } catch (err) {
      showNotice("err", err instanceof Error ? err.message : "Could not delete quiz question.");
    }
  };

  // ---- Scoring Config & Live Simulator handlers ----
  const handleSaveScoring = async (event: FormEvent) => {
    event.preventDefault();
    setScoringError(null);
    const parsed = scoringConfigSchema.safeParse(scoringDraft);
    if (!parsed.success) {
      setScoringError(parsed.error.issues[0]?.message ?? "Review scoring weights.");
      return;
    }
    setSavingScoring(true);
    try {
      await runSaveScoring({ data: parsed.data });
      await refreshAllData();
      showNotice("ok", "Saved scoring weights. Public quiz matches updated.");
    } catch (err) {
      setScoringError(err instanceof Error ? err.message : "Unable to save scoring weights.");
    } finally {
      setSavingScoring(false);
    }
  };

  const simulatedMatches = useMemo(() => {
    if (!dashboardData?.colleges.length) return [];
    const profiles: CollegeProfile[] = dashboardData.colleges.map((item) => ({
      ...item,
      gallery: item.gallery.map((photo) => ({
        src: photo.imageUrl,
        label: photo.label,
        caption: photo.caption,
      })),
    }));
    const validScoring = scoringConfigSchema.safeParse(scoringDraft);
    const configToUse = validScoring.success ? validScoring.data : DEFAULT_SCORING_CONFIG;
    return scoreAllColleges(
      {
        0: simField,
        1: simCity,
        2: simBudget,
        4: simPriorities,
      },
      simSubject,
      profiles,
      configToUse,
    );
  }, [
    dashboardData?.colleges,
    simField,
    simCity,
    simBudget,
    simPriorities,
    simSubject,
    scoringDraft,
  ]);

  // ---- Enquiries handlers ----
  const confirmDeleteEnquiry = async () => {
    if (!deleteEnquiryTarget) return;
    try {
      await runDeleteEnquiry({ data: { id: deleteEnquiryTarget.id } });
      await refreshAllData();
      if (selectedEnquiry?.id === deleteEnquiryTarget.id) {
        setSelectedEnquiry(null);
      }
      setDeleteEnquiryTarget(null);
      showNotice("ok", "Deleted student enquiry.");
    } catch (err) {
      showNotice("err", err instanceof Error ? err.message : "Could not delete enquiry.");
    }
  };

  // ---- Admin Allowlist handlers ----
  const handleAddAdminUser = async (event: FormEvent) => {
    event.preventDefault();
    setAdminAccessError(null);
    const parsed = adminUserInputSchema.safeParse({
      email: newAdminEmail,
      displayName: newAdminName,
      role: newAdminRole,
    });
    if (!parsed.success) {
      setAdminAccessError(parsed.error.issues[0]?.message ?? "Enter a valid email and name.");
      return;
    }
    try {
      await runAddAdmin({ data: parsed.data });
      await refreshAllData();
      setNewAdminEmail("");
      setNewAdminName("");
      showNotice("ok", `Allowlisted ${parsed.data.email}.`);
    } catch (err) {
      setAdminAccessError(err instanceof Error ? err.message : "Could not add admin user.");
    }
  };

  const handleRemoveAdminUser = async (email: string) => {
    setAdminAccessError(null);
    try {
      await runRemoveAdmin({ data: { email } });
      await refreshAllData();
      showNotice("ok", `Removed ${email} from allowlist.`);
    } catch (err) {
      setAdminAccessError(err instanceof Error ? err.message : "Could not remove admin user.");
    }
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_SETUP_SQL);
      setCopiedSql(true);
      window.setTimeout(() => setCopiedSql(false), 2500);
    } catch {
      showNotice("err", "Clipboard access blocked — select the SQL block manually.");
    }
  };

  // Filtered lists
  const filteredColleges = useMemo(() => {
    const items = dashboardData?.colleges ?? [];
    return items.filter((college) => {
      const q =
        `${college.name} ${college.city} ${college.course} ${college.discipline}`.toLowerCase();
      const matchesQ = q.includes(collegeSearch.trim().toLowerCase());
      const matchesDiscipline =
        collegeDisciplineFilter === "All disciplines" ||
        college.discipline === collegeDisciplineFilter;
      const matchesStatus =
        collegeStatusFilter === "all" ||
        (collegeStatusFilter === "published" ? college.isPublished : !college.isPublished);
      return matchesQ && matchesDiscipline && matchesStatus;
    });
  }, [dashboardData?.colleges, collegeSearch, collegeDisciplineFilter, collegeStatusFilter]);

  const filteredEnquiries = useMemo(() => {
    const items = dashboardData?.enquiries ?? [];
    return items.filter((item) => {
      const q =
        `${item.name} ${item.phone} ${item.email ?? ""} ${item.college ?? ""}`.toLowerCase();
      const matchesQ = q.includes(enquirySearch.trim().toLowerCase());
      const matchesArea = enquiryFilter === "All areas" || item.interest === enquiryFilter;
      return matchesQ && matchesArea;
    });
  }, [dashboardData?.enquiries, enquirySearch, enquiryFilter]);

  if (authLoading || !authStatus?.actor?.isAdmin) {
    return (
      <main className="admin-auth-shell">
        <div className="admin-loading-state">Checking admin session…</div>
      </main>
    );
  }

  const actor = authStatus.actor;
  const health = dashboardData?.health;

  return (
    <div className="admin-layout">
      {sidebarOpen && (
        <button
          type="button"
          className="admin-sidebar-backdrop"
          aria-label="Close navigation drawer"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside className={`admin-sidebar ${sidebarOpen ? "open" : ""}`} aria-label="Admin navigation">
        <div className="admin-sidebar-head">
          <Link to="/" className="brand compact">
            <span className="brand-mark" aria-hidden="true">
              <ButterflyMark />
            </span>
            <span className="brand-text">
              <strong>Arthaprakriya</strong>
              <small>Admin Workspace</small>
            </span>
          </Link>
          <button
            type="button"
            className="admin-sidebar-close"
            aria-label="Close menu"
            onClick={() => setSidebarOpen(false)}
          >
            <X size={18} />
          </button>
        </div>

        <nav className="admin-nav">
          <button
            type="button"
            className={`admin-nav-item ${section === "colleges" ? "active" : ""}`}
            onClick={() => {
              setSection("colleges");
              setSidebarOpen(false);
            }}
          >
            <Building2 size={16} />
            <span>Colleges</span>
            <span className="admin-nav-count">{dashboardData?.colleges.length ?? 0}</span>
          </button>
          <button
            type="button"
            className={`admin-nav-item ${section === "images" ? "active" : ""}`}
            onClick={() => {
              setSection("images");
              setSidebarOpen(false);
            }}
          >
            <Images size={16} />
            <span>Specific Images</span>
          </button>
          <button
            type="button"
            className={`admin-nav-item ${section === "questions" ? "active" : ""}`}
            onClick={() => {
              setSection("questions");
              setSidebarOpen(false);
            }}
          >
            <HelpCircle size={16} />
            <span>Quiz Questions</span>
            <span className="admin-nav-count">{dashboardData?.questions.length ?? 0}</span>
          </button>
          <button
            type="button"
            className={`admin-nav-item ${section === "scoring" ? "active" : ""}`}
            onClick={() => {
              setSection("scoring");
              setSidebarOpen(false);
            }}
          >
            <SlidersHorizontal size={16} />
            <span>Scoring &amp; Simulator</span>
          </button>
          <button
            type="button"
            className={`admin-nav-item ${section === "enquiries" ? "active" : ""}`}
            onClick={() => {
              setSection("enquiries");
              setSidebarOpen(false);
            }}
          >
            <Inbox size={16} />
            <span>Advisor Enquiries</span>
            <span className="admin-nav-count">{dashboardData?.enquiries.length ?? 0}</span>
          </button>
          <button
            type="button"
            className={`admin-nav-item ${section === "access" ? "active" : ""}`}
            onClick={() => {
              setSection("access");
              setSidebarOpen(false);
            }}
          >
            <Database size={16} />
            <span>Access &amp; Supabase</span>
          </button>
        </nav>

        <div className="admin-sidebar-foot">
          <div className="admin-account-summary">
            <strong>{actor.displayName}</strong>
            <small>{actor.email}</small>
          </div>
          <button type="button" className="admin-signout-btn" onClick={() => void handleSignOut()}>
            <LogOut size={15} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      <div className="admin-main-wrap">
        <header className="admin-topbar">
          <div className="admin-topbar-left">
            <button
              type="button"
              className="admin-menu-trigger"
              aria-label="Open admin navigation"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu size={19} />
            </button>
            <div className="admin-breadcrumb">
              <span>Admin</span>
              <span aria-hidden="true">/</span>
              <strong>{SECTION_LABELS[section]}</strong>
            </div>
          </div>
          <div className="admin-topbar-right">
            <Link to="/" className="button-secondary admin-preview-link">
              <span>View live site</span>
              <ArrowUpRight size={15} />
            </Link>
          </div>
        </header>

        <main className="admin-content">
          {bannerNotice && (
            <div className={`admin-notice ${bannerNotice.kind}`} role="status">
              <span>{bannerNotice.text}</span>
              <button type="button" aria-label="Dismiss" onClick={() => setBannerNotice(null)}>
                <X size={15} />
              </button>
            </div>
          )}

          {health && health.envConfigured && health.tablesReady && health.usingSeedFallback && (
            <div className="admin-seed-banner">
              <div>
                <strong>Supabase tables are ready</strong>
                <span>
                  Import the default 6 colleges, gallery photos, quiz steps, and scoring weights
                  into Supabase so your live edits persist directly in Postgres.
                </span>
              </div>
              <button
                type="button"
                className="button-primary"
                onClick={() => void handleSeedDefaults()}
              >
                Import default catalog
              </button>
            </div>
          )}

          {health && (!health.envConfigured || !health.tablesReady) && section !== "access" && (
            <div className="admin-setup-strip">
              <span>
                {!health.envConfigured
                  ? "Running in preview store mode — changes update the live app during this preview session. Connect Supabase env vars to persist permanently."
                  : `Missing Supabase table(s): ${health.missingTables.join(", ")}. Run the SQL schema in Access & Supabase.`}
              </span>
              <button
                type="button"
                className="admin-strip-link"
                onClick={() => setSection("access")}
              >
                Open setup guide
              </button>
            </div>
          )}

          {dashboardError && (
            <div className="admin-notice err" role="alert">
              <span>
                {dashboardError instanceof Error
                  ? dashboardError.message
                  : "Unable to load admin workspace data."}
              </span>
            </div>
          )}

          {dashboardLoading ? (
            <div className="admin-skeleton-grid" aria-busy="true">
              <div className="admin-skeleton-row" />
              <div className="admin-skeleton-row" />
              <div className="admin-skeleton-row" />
            </div>
          ) : (
            <>
              {/* ---- TAB 1: COLLEGES CRUD ---- */}
              {section === "colleges" && (
                <section className="admin-section">
                  <div className="admin-section-head">
                    <div>
                      <h1>Partner colleges</h1>
                      <p>
                        Add, update, publish, or remove institutions shown in discovery and search.
                      </p>
                    </div>
                    <button type="button" className="button-primary" onClick={openCreateCollege}>
                      <Plus size={16} />
                      <span>Add college</span>
                    </button>
                  </div>

                  <div className="admin-toolbar">
                    <label className="admin-search">
                      <Search size={16} />
                      <input
                        placeholder="Search by college, city, or course"
                        value={collegeSearch}
                        onChange={(e) => setCollegeSearch(e.target.value)}
                      />
                    </label>
                    <select
                      aria-label="Filter colleges by discipline"
                      value={collegeDisciplineFilter}
                      onChange={(e) => setCollegeDisciplineFilter(e.target.value)}
                    >
                      <option>All disciplines</option>
                      {DISCIPLINE_OPTIONS.map((option) => (
                        <option key={option}>{option}</option>
                      ))}
                    </select>
                    <div className="admin-segmented" role="group" aria-label="Publish status">
                      {(["all", "published", "draft"] as const).map((status) => (
                        <button
                          key={status}
                          type="button"
                          className={collegeStatusFilter === status ? "active" : ""}
                          onClick={() => setCollegeStatusFilter(status)}
                        >
                          {status === "all"
                            ? "All"
                            : status === "published"
                              ? "Published"
                              : "Draft"}
                        </button>
                      ))}
                    </div>
                  </div>

                  {filteredColleges.length === 0 ? (
                    <div className="admin-empty-card">
                      <p>No colleges match the active filters.</p>
                      <button
                        type="button"
                        className="button-secondary"
                        onClick={openCreateCollege}
                      >
                        Add first college
                      </button>
                    </div>
                  ) : (
                    <div className="admin-table-wrap">
                      <table className="admin-table">
                        <thead>
                          <tr>
                            <th>Institution</th>
                            <th>City</th>
                            <th>Discipline</th>
                            <th className="num">Annual fee</th>
                            <th className="num">Base score</th>
                            <th className="num">Photos</th>
                            <th>Status</th>
                            <th className="actions">Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredColleges.map((college) => (
                            <tr key={college.id}>
                              <td>
                                <div className="admin-college-cell">
                                  <img
                                    src={college.image}
                                    alt={college.name}
                                    width={48}
                                    height={36}
                                    referrerPolicy="no-referrer"
                                  />
                                  <div>
                                    <strong>{college.name}</strong>
                                    <small>{college.course}</small>
                                  </div>
                                </div>
                              </td>
                              <td>{college.city}</td>
                              <td>{college.discipline}</td>
                              <td className="num">{college.fee}</td>
                              <td className="num">{college.baseScore}</td>
                              <td className="num">{college.gallery.length}</td>
                              <td>
                                <span
                                  className={`admin-status-text ${college.isPublished ? "ok" : "warn"}`}
                                >
                                  {college.isPublished ? "Published" : "Draft"}
                                </span>
                              </td>
                              <td className="actions">
                                <div className="admin-row-btns">
                                  <button
                                    type="button"
                                    className="admin-icon-btn"
                                    title="Manage gallery images"
                                    aria-label={`Manage images for ${college.name}`}
                                    onClick={() => {
                                      setSelectedImageCollegeId(college.id);
                                      setSection("images");
                                    }}
                                  >
                                    <Images size={15} />
                                  </button>
                                  <button
                                    type="button"
                                    className="admin-icon-btn"
                                    title="Edit college"
                                    aria-label={`Edit ${college.name}`}
                                    onClick={() => openEditCollege(college)}
                                  >
                                    <Pencil size={15} />
                                  </button>
                                  <button
                                    type="button"
                                    className="admin-icon-btn danger"
                                    title="Delete college"
                                    aria-label={`Delete ${college.name}`}
                                    onClick={() => setDeleteCollegeTarget(college)}
                                  >
                                    <Trash2 size={15} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              )}

              {/* ---- TAB 2: SPECIFIC IMAGES ---- */}
              {section === "images" && (
                <section className="admin-section">
                  <div className="admin-section-head">
                    <div>
                      <h1>College-specific images</h1>
                      <p>
                        Manage each institution&rsquo;s hero banner and ordered campus gallery
                        photos via Supabase Storage uploads or image URLs.
                      </p>
                    </div>
                    <select
                      className="admin-college-picker"
                      aria-label="Select college to manage images"
                      value={selectedImageCollegeId}
                      onChange={(e) => setSelectedImageCollegeId(e.target.value)}
                    >
                      {(dashboardData?.colleges ?? []).map((college) => (
                        <option key={college.id} value={college.id}>
                          {college.name} ({college.city})
                        </option>
                      ))}
                    </select>
                  </div>

                  {!selectedImageCollege ? (
                    <div className="admin-empty-card">
                      <p>Create a college first to attach hero and campus gallery photography.</p>
                    </div>
                  ) : (
                    <div className="admin-images-layout">
                      <article className="admin-panel">
                        <div className="admin-panel-head">
                          <h2>Primary hero image</h2>
                          <span>Shown on college cards &amp; detail banner</span>
                        </div>
                        <div className="admin-hero-preview">
                          <img
                            src={selectedImageCollege.image}
                            alt={`${selectedImageCollege.name} hero`}
                            referrerPolicy="no-referrer"
                          />
                        </div>
                        <div className="admin-hero-controls">
                          <label className="button-secondary admin-upload-label">
                            <Upload size={15} />
                            <span>{uploadingHero ? "Uploading…" : "Upload hero photo"}</span>
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              hidden
                              disabled={uploadingHero}
                              onChange={(e) => void handleUploadHeroForSelectedCollege(e)}
                            />
                          </label>
                          <div className="admin-url-apply">
                            <input
                              aria-label="Hero image URL"
                              value={heroUrlDraft}
                              onChange={(e) => setHeroUrlDraft(e.target.value)}
                              placeholder="https://... or /assets/..."
                            />
                            <button
                              type="button"
                              className="button-primary"
                              onClick={() => void handleApplyHeroUrl(heroUrlDraft)}
                            >
                              Apply URL
                            </button>
                          </div>
                        </div>
                        <div className="admin-preset-strip">
                          <span>Quick presets:</span>
                          <div className="admin-preset-grid">
                            {presetCollegeImages.slice(0, 6).map((preset) => (
                              <button
                                key={preset.label}
                                type="button"
                                className="admin-preset-thumb"
                                onClick={() => void handleApplyHeroUrl(preset.src)}
                              >
                                <img
                                  src={preset.src}
                                  alt={preset.label}
                                  referrerPolicy="no-referrer"
                                />
                                <span>{preset.label}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      </article>

                      <article className="admin-panel">
                        <div className="admin-panel-head">
                          <h2>Campus gallery ({selectedImageCollege.gallery.length})</h2>
                          <span>Displayed in the Life Around Campus section &amp; lightbox</span>
                        </div>

                        <form
                          className="admin-gallery-add-form"
                          onSubmit={(e) => void handleAddGalleryPhoto(e)}
                        >
                          <div className="admin-gallery-add-top">
                            <label className="button-secondary admin-upload-label">
                              <Upload size={15} />
                              <span>{uploadingGalleryFile ? "Uploading…" : "Upload file"}</span>
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                hidden
                                disabled={uploadingGalleryFile}
                                onChange={(e) => void handleUploadGalleryFile(e)}
                              />
                            </label>
                            <input
                              aria-label="Gallery image URL"
                              value={newGalleryUrl}
                              onChange={(e) => {
                                setNewGalleryUrl(e.target.value);
                                setNewGalleryStoragePath(null);
                              }}
                              placeholder="Or paste image URL (https://...)"
                            />
                          </div>
                          <div className="admin-gallery-add-meta">
                            <input
                              aria-label="Photo label"
                              value={newGalleryLabel}
                              onChange={(e) => setNewGalleryLabel(e.target.value)}
                              placeholder="Label (e.g. Robotics Lab)"
                            />
                            <input
                              aria-label="Photo caption"
                              value={newGalleryCaption}
                              onChange={(e) => setNewGalleryCaption(e.target.value)}
                              placeholder="Short caption describing the space"
                            />
                            <button type="submit" className="button-primary">
                              <Plus size={15} />
                              <span>Add photo</span>
                            </button>
                          </div>
                          <div className="admin-preset-inline">
                            <span>Or pick sample campus image:</span>
                            {presetCollegeImages.slice(6).map((preset) => (
                              <button
                                key={preset.label}
                                type="button"
                                className="admin-text-btn"
                                onClick={() => {
                                  setNewGalleryUrl(preset.src);
                                  setNewGalleryStoragePath(null);
                                  if (!newGalleryLabel) setNewGalleryLabel(preset.label);
                                }}
                              >
                                {preset.label}
                              </button>
                            ))}
                          </div>
                        </form>

                        {selectedImageCollege.gallery.length === 0 ? (
                          <div className="admin-empty-card">
                            <p>No campus gallery photos yet for this college.</p>
                          </div>
                        ) : (
                          <div className="admin-gallery-list">
                            {selectedImageCollege.gallery.map((photo, index) => (
                              <div className="admin-gallery-row" key={photo.id}>
                                <img
                                  src={photo.imageUrl}
                                  alt={photo.label}
                                  referrerPolicy="no-referrer"
                                />
                                <div className="admin-gallery-row-info">
                                  <strong>{photo.label}</strong>
                                  <small>{photo.caption}</small>
                                </div>
                                <div className="admin-row-btns">
                                  <button
                                    type="button"
                                    className="admin-icon-btn"
                                    aria-label="Move photo earlier"
                                    disabled={index === 0}
                                    onClick={() => void handleMoveGalleryPhoto(index, -1)}
                                  >
                                    <ArrowUp size={15} />
                                  </button>
                                  <button
                                    type="button"
                                    className="admin-icon-btn"
                                    aria-label="Move photo later"
                                    disabled={index === selectedImageCollege.gallery.length - 1}
                                    onClick={() => void handleMoveGalleryPhoto(index, 1)}
                                  >
                                    <ArrowDown size={15} />
                                  </button>
                                  <button
                                    type="button"
                                    className="admin-icon-btn"
                                    aria-label={`Edit ${photo.label}`}
                                    onClick={() => setEditingGalleryPhoto({ ...photo })}
                                  >
                                    <Pencil size={15} />
                                  </button>
                                  <button
                                    type="button"
                                    className="admin-icon-btn danger"
                                    aria-label={`Remove ${photo.label}`}
                                    onClick={() => setDeleteGalleryTarget(photo)}
                                  >
                                    <Trash2 size={15} />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </article>
                    </div>
                  )}
                </section>
              )}

              {/* ---- TAB 3: QUIZ QUESTIONS ---- */}
              {section === "questions" && (
                <section className="admin-section">
                  <div className="admin-section-head">
                    <div>
                      <h1>Discovery quiz questions</h1>
                      <p>
                        Edit step order, question titles, answer choices, multi-select mode, and
                        side panel photography.
                      </p>
                    </div>
                    <button type="button" className="button-primary" onClick={openCreateQuestion}>
                      <Plus size={16} />
                      <span>Add question</span>
                    </button>
                  </div>

                  <div className="admin-question-list">
                    {(dashboardData?.questions ?? []).map((question, index) => (
                      <article className="admin-question-card" key={question.id}>
                        <div className="admin-question-main">
                          <span className="admin-step-num">
                            Step 0{index + 1} · {question.multi ? "Multi-select" : "Single choice"}
                          </span>
                          <h2>{question.title}</h2>
                          <p>{question.description}</p>
                          <div className="admin-question-meta">
                            <span>Aside: &ldquo;{question.aside}&rdquo;</span>
                            <span>{question.options.length} options</span>
                            <span>{question.images.length} side image(s)</span>
                          </div>
                        </div>
                        <div className="admin-row-btns">
                          <button
                            type="button"
                            className="admin-icon-btn"
                            aria-label="Move question up"
                            disabled={index === 0}
                            onClick={() => void handleMoveQuestion(index, -1)}
                          >
                            <ArrowUp size={15} />
                          </button>
                          <button
                            type="button"
                            className="admin-icon-btn"
                            aria-label="Move question down"
                            disabled={index === (dashboardData?.questions.length ?? 0) - 1}
                            onClick={() => void handleMoveQuestion(index, 1)}
                          >
                            <ArrowDown size={15} />
                          </button>
                          <button
                            type="button"
                            className="admin-icon-btn"
                            aria-label={`Edit ${question.title}`}
                            onClick={() => openEditQuestion(question)}
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            type="button"
                            className="admin-icon-btn danger"
                            aria-label={`Delete ${question.title}`}
                            onClick={() => setDeleteQuestionTarget(question)}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                </section>
              )}

              {/* ---- TAB 4: SCORING & LIVE SIMULATOR ---- */}
              {section === "scoring" && (
                <section className="admin-section">
                  <div className="admin-section-head">
                    <div>
                      <h1>Match scoring weights &amp; live tester</h1>
                      <p>
                        Calibrate how student quiz answers translate into college match percentages
                        and test rankings in real time.
                      </p>
                    </div>
                  </div>

                  <div className="admin-scoring-grid">
                    <form className="admin-panel" onSubmit={(e) => void handleSaveScoring(e)}>
                      <div className="admin-panel-head">
                        <h2>Scoring rules</h2>
                        <span>Applied to each college&rsquo;s Base Score</span>
                      </div>

                      <div className="admin-scoring-fields">
                        {(
                          [
                            ["disciplineMatchPts", "Discipline match bonus (+pts)", 0, 50],
                            ["cityMatchPts", "Preferred city bonus (+pts)", 0, 40],
                            ["budgetMatchPts", "Within budget bonus (+pts)", 0, 40],
                            ["priorityEachPts", "Each matched priority (+pts)", 0, 20],
                            ["priorityMaxPts", "Max total priority bonus", 0, 40],
                            ["subjectMatchPts", "Preferred subject keyword (+pts)", 0, 30],
                            ["minScore", "Minimum match floor (%)", 0, 99],
                            ["maxScore", "Maximum match cap (%)", 1, 100],
                          ] as const
                        ).map(([key, label, min, max]) => (
                          <div className="admin-field" key={key}>
                            <label htmlFor={`score-${key}`}>{label}</label>
                            <input
                              id={`score-${key}`}
                              type="number"
                              min={min}
                              max={max}
                              value={scoringDraft[key]}
                              onChange={(e) =>
                                setScoringDraft((prev) => ({
                                  ...prev,
                                  [key]: Number(e.target.value) || 0,
                                }))
                              }
                            />
                          </div>
                        ))}
                      </div>

                      {scoringError && (
                        <p className="admin-form-error" role="alert">
                          {scoringError}
                        </p>
                      )}

                      <div className="admin-panel-actions">
                        <button
                          type="button"
                          className="button-secondary"
                          onClick={() => setScoringDraft({ ...DEFAULT_SCORING_CONFIG })}
                        >
                          <RotateCcw size={14} />
                          <span>Reset defaults</span>
                        </button>
                        <button type="submit" className="button-primary" disabled={savingScoring}>
                          <Check size={15} />
                          <span>{savingScoring ? "Saving…" : "Save scoring rules"}</span>
                        </button>
                      </div>
                    </form>

                    <article className="admin-panel">
                      <div className="admin-panel-head">
                        <h2>Live match simulator</h2>
                        <span>Updates instantly as you adjust weights</span>
                      </div>

                      <div className="admin-sim-inputs">
                        <div className="admin-field">
                          <label htmlFor="sim-field">Study path</label>
                          <select
                            id="sim-field"
                            value={simField}
                            onChange={(e) => setSimField(e.target.value)}
                          >
                            {DISCIPLINE_OPTIONS.map((item) => (
                              <option key={item}>{item}</option>
                            ))}
                          </select>
                        </div>
                        <div className="admin-field">
                          <label htmlFor="sim-city">Preferred city</label>
                          <select
                            id="sim-city"
                            value={simCity}
                            onChange={(e) => setSimCity(e.target.value)}
                          >
                            {[
                              "Bengaluru",
                              "Mumbai",
                              "Delhi NCR",
                              "Pune",
                              "Chennai",
                              "Open to anywhere",
                            ].map((item) => (
                              <option key={item}>{item}</option>
                            ))}
                          </select>
                        </div>
                        <div className="admin-field">
                          <label htmlFor="sim-budget">Annual budget</label>
                          <select
                            id="sim-budget"
                            value={simBudget}
                            onChange={(e) => setSimBudget(e.target.value)}
                          >
                            {[
                              "Under ₹2 lakh",
                              "₹2–5 lakh",
                              "₹5–10 lakh",
                              "₹10–20 lakh",
                              "I’m still exploring",
                            ].map((item) => (
                              <option key={item}>{item}</option>
                            ))}
                          </select>
                        </div>
                        <div className="admin-field">
                          <label htmlFor="sim-subject">Subject keyword</label>
                          <input
                            id="sim-subject"
                            value={simSubject}
                            onChange={(e) => setSimSubject(e.target.value)}
                            placeholder="e.g. Computer Science, Design, Law"
                          />
                        </div>
                      </div>

                      <div className="admin-sim-priorities">
                        <span>Priorities:</span>
                        <div className="admin-check-grid">
                          {HIGHLIGHT_OPTIONS.map((priority) => {
                            const checked = simPriorities.includes(priority);
                            return (
                              <label key={priority} className="admin-check-chip">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    setSimPriorities((prev) =>
                                      checked
                                        ? prev.filter((item) => item !== priority)
                                        : [...prev, priority],
                                    )
                                  }
                                />
                                <span>{priority}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>

                      <div className="admin-sim-results">
                        {simulatedMatches.map((match, idx) => {
                          const b = match.scoreBreakdown;
                          return (
                            <div
                              key={match.id}
                              className={`admin-sim-row ${idx < 3 ? "top3" : ""}`}
                            >
                              <div className="admin-sim-row-head">
                                <span>
                                  #{idx + 1} · {match.name}
                                </span>
                                <strong>{match.match}</strong>
                              </div>
                              <div className="admin-sim-breakdown">
                                Base {b.baseScore} + Field {b.disciplinePts} + City {b.cityPts} +
                                Budget {b.budgetPts} + Priorities {b.priorityPts} + Subject{" "}
                                {b.subjectPts} = {b.rawScore}
                                {b.rawScore !== b.cappedScore
                                  ? ` → capped ${b.cappedScore}%`
                                  : "%"}{" "}
                                · <em>{match.tag}</em>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </article>
                  </div>
                </section>
              )}

              {/* ---- TAB 5: ADVISOR ENQUIRIES ---- */}
              {section === "enquiries" && (
                <section className="admin-section">
                  <div className="admin-section-head">
                    <div>
                      <h1>Advisor enquiries</h1>
                      <p>
                        Incoming student callback requests saved from the &ldquo;Talk to an
                        advisor&rdquo; form.
                      </p>
                    </div>
                  </div>

                  <div className="admin-toolbar">
                    <label className="admin-search">
                      <Search size={16} />
                      <input
                        placeholder="Search by student name, phone, or college"
                        value={enquirySearch}
                        onChange={(e) => setEnquirySearch(e.target.value)}
                      />
                    </label>
                    <select
                      aria-label="Filter enquiries by interest"
                      value={enquiryFilter}
                      onChange={(e) => setEnquiryFilter(e.target.value)}
                    >
                      <option>All areas</option>
                      {[...DISCIPLINE_OPTIONS, "Not sure yet"].map((item) => (
                        <option key={item}>{item}</option>
                      ))}
                    </select>
                  </div>

                  {filteredEnquiries.length === 0 ? (
                    <div className="admin-empty-card">
                      <p>No student enquiries recorded yet.</p>
                    </div>
                  ) : (
                    <div className="admin-table-wrap">
                      <table className="admin-table">
                        <thead>
                          <tr>
                            <th>Submitted</th>
                            <th>Student</th>
                            <th>Phone</th>
                            <th>Interested in</th>
                            <th>College viewed</th>
                            <th className="actions">Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredEnquiries.map((enquiry) => (
                            <tr
                              key={enquiry.id}
                              className="admin-clickable-row"
                              onClick={() => setSelectedEnquiry(enquiry)}
                            >
                              <td className="num">
                                {new Date(enquiry.createdAt).toLocaleDateString("en-IN", {
                                  day: "2-digit",
                                  month: "short",
                                  year: "numeric",
                                })}
                              </td>
                              <td>
                                <strong>{enquiry.name}</strong>
                                {enquiry.email && <small>{enquiry.email}</small>}
                              </td>
                              <td className="num">{enquiry.phone}</td>
                              <td>{enquiry.interest || "—"}</td>
                              <td>{enquiry.college || "General guidance"}</td>
                              <td className="actions" onClick={(e) => e.stopPropagation()}>
                                <button
                                  type="button"
                                  className="admin-icon-btn danger"
                                  aria-label={`Delete enquiry from ${enquiry.name}`}
                                  onClick={() => setDeleteEnquiryTarget(enquiry)}
                                >
                                  <Trash2 size={15} />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              )}

              {/* ---- TAB 6: ACCESS & SUPABASE SETUP ---- */}
              {section === "access" && (
                <section className="admin-section">
                  <div className="admin-section-head">
                    <div>
                      <h1>Admin allowlist &amp; Supabase setup</h1>
                      <p>
                        Control which Google and password accounts may enter `/admin`, and copy the
                        Supabase schema &amp; Storage setup SQL.
                      </p>
                    </div>
                  </div>

                  <div className="admin-access-grid">
                    <article className="admin-panel">
                      <div className="admin-panel-head">
                        <h2>Allowlisted admins</h2>
                        <span>Checked on every Google &amp; password sign-in</span>
                      </div>

                      <form
                        className="admin-allow-form"
                        onSubmit={(e) => void handleAddAdminUser(e)}
                      >
                        <input
                          type="email"
                          placeholder="admin@arthaprakriya.com"
                          value={newAdminEmail}
                          onChange={(e) => setNewAdminEmail(e.target.value)}
                          required
                        />
                        <input
                          placeholder="Display name"
                          value={newAdminName}
                          onChange={(e) => setNewAdminName(e.target.value)}
                          required
                        />
                        <select
                          aria-label="Admin role"
                          value={newAdminRole}
                          onChange={(e) =>
                            setNewAdminRole(e.target.value === "owner" ? "owner" : "editor")
                          }
                        >
                          <option value="editor">Editor</option>
                          <option value="owner">Owner</option>
                        </select>
                        <button type="submit" className="button-primary">
                          <Plus size={15} />
                          <span>Allowlist</span>
                        </button>
                      </form>

                      {adminAccessError && (
                        <p className="admin-form-error" role="alert">
                          {adminAccessError}
                        </p>
                      )}

                      <div className="admin-allow-list">
                        {(dashboardData?.adminUsers ?? []).length === 0 ? (
                          <p className="admin-muted-copy">
                            No rows in `admin_users` yet (access governed by `ADMIN_EMAILS`).
                          </p>
                        ) : (
                          (dashboardData?.adminUsers ?? []).map((user) => (
                            <div className="admin-allow-row" key={user.email}>
                              <div>
                                <strong>{user.displayName}</strong>
                                <small>
                                  {user.email} · {user.role}
                                </small>
                              </div>
                              <button
                                type="button"
                                className="admin-icon-btn danger"
                                aria-label={`Remove ${user.email}`}
                                disabled={user.email === actor.email}
                                onClick={() => void handleRemoveAdminUser(user.email)}
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          ))
                        )}
                      </div>
                    </article>

                    <article className="admin-panel">
                      <div className="admin-panel-head">
                        <h2>Supabase status &amp; SQL schema</h2>
                        <span>
                          {health?.envConfigured ? "Supabase env connected" : "Env vars pending"}
                        </span>
                      </div>

                      <div className="admin-health-list">
                        <div>
                          <ShieldCheck size={15} />
                          <span>
                            Supabase credentials:{" "}
                            <strong>
                              {health?.envConfigured ? "Connected" : "Not configured"}
                            </strong>
                          </span>
                        </div>
                        <div>
                          <Database size={15} />
                          <span>
                            Database tables:{" "}
                            <strong>
                              {health?.tablesReady
                                ? "All ready"
                                : `Pending (${health?.missingTables.join(", ") ?? "schema"})`}
                            </strong>
                          </span>
                        </div>
                        <div>
                          <Images size={15} />
                          <span>
                            Storage bucket (`college-media`):{" "}
                            <strong>{health?.storageReady ? "Ready" : "Pending"}</strong>
                          </span>
                        </div>
                      </div>

                      <ol className="admin-setup-steps">
                        <li>
                          In Supabase Auth &rarr; Providers, enable <strong>Google</strong> and add{" "}
                          <code>
                            {typeof window !== "undefined"
                              ? `${window.location.origin}/admin/login`
                              : "/admin/login"}
                          </code>{" "}
                          to Redirect URLs.
                        </li>
                        <li>
                          Copy the SQL below and apply it via Lovable Cloud or the Supabase SQL
                          Editor to create tables, Row Level Security, and the{" "}
                          <code>college-media</code> bucket.
                        </li>
                        <li>
                          Set <code>ADMIN_EMAILS</code> (comma-separated) in server secrets or
                          insert your email into <code>public.admin_users</code>.
                        </li>
                      </ol>

                      <div className="admin-sql-wrap">
                        <div className="admin-sql-head">
                          <span>Supabase Schema + RLS + Storage SQL</span>
                          <button
                            type="button"
                            className="button-secondary"
                            onClick={() => void handleCopySql()}
                          >
                            <Copy size={14} />
                            <span>{copiedSql ? "Copied SQL" : "Copy SQL"}</span>
                          </button>
                        </div>
                        <pre className="admin-sql-pre">{SUPABASE_SETUP_SQL}</pre>
                      </div>
                    </article>
                  </div>
                </section>
              )}
            </>
          )}
        </main>
      </div>

      {/* ---- COLLEGE ADD / EDIT DIALOG ---- */}
      <Dialog.Root
        open={Boolean(editingCollege)}
        onOpenChange={(open) => {
          if (!open) setEditingCollege(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="adv-overlay" />
          <Dialog.Content className="admin-modal">
            <Dialog.Close className="adv-close" aria-label="Close college editor">
              <X size={18} />
            </Dialog.Close>
            <Dialog.Title className="admin-modal-title">
              {isNewCollege ? "Add college" : `Edit ${editingCollege?.name ?? "college"}`}
            </Dialog.Title>
            {editingCollege && (
              <form className="admin-modal-form" onSubmit={(e) => void handleSaveCollege(e)}>
                <div className="admin-field">
                  <label htmlFor="col-name">College name</label>
                  <input
                    id="col-name"
                    value={editingCollege.name}
                    onChange={(e) => {
                      const nextName = e.target.value;
                      setEditingCollege((prev) =>
                        prev
                          ? {
                              ...prev,
                              name: nextName,
                              id: isNewCollege ? slugifyCollegeName(nextName) : prev.id,
                            }
                          : prev,
                      );
                    }}
                    required
                  />
                </div>
                <div className="admin-field">
                  <label htmlFor="col-id">Slug ID</label>
                  <input
                    id="col-id"
                    value={editingCollege.id}
                    disabled={!isNewCollege}
                    onChange={(e) =>
                      setEditingCollege((prev) =>
                        prev ? { ...prev, id: slugifyCollegeName(e.target.value) } : prev,
                      )
                    }
                    required
                  />
                </div>
                <div className="admin-field">
                  <label htmlFor="col-city">City (used for matching)</label>
                  <input
                    id="col-city"
                    value={editingCollege.city}
                    onChange={(e) =>
                      setEditingCollege((prev) => (prev ? { ...prev, city: e.target.value } : prev))
                    }
                    required
                  />
                </div>
                <div className="admin-field">
                  <label htmlFor="col-location">Display location</label>
                  <input
                    id="col-location"
                    value={editingCollege.location}
                    onChange={(e) =>
                      setEditingCollege((prev) =>
                        prev ? { ...prev, location: e.target.value } : prev,
                      )
                    }
                    placeholder="Bengaluru, Karnataka"
                    required
                  />
                </div>
                <div className="admin-field">
                  <label htmlFor="col-discipline">Discipline</label>
                  <select
                    id="col-discipline"
                    value={editingCollege.discipline}
                    onChange={(e) =>
                      setEditingCollege((prev) =>
                        prev ? { ...prev, discipline: e.target.value } : prev,
                      )
                    }
                  >
                    {DISCIPLINE_OPTIONS.map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                </div>
                <div className="admin-field">
                  <label htmlFor="col-course">Primary programme</label>
                  <input
                    id="col-course"
                    value={editingCollege.course}
                    onChange={(e) =>
                      setEditingCollege((prev) =>
                        prev ? { ...prev, course: e.target.value } : prev,
                      )
                    }
                    required
                  />
                </div>
                <div className="admin-field">
                  <label htmlFor="col-fee">Fee display label</label>
                  <input
                    id="col-fee"
                    value={editingCollege.fee}
                    onChange={(e) =>
                      setEditingCollege((prev) => (prev ? { ...prev, fee: e.target.value } : prev))
                    }
                    placeholder="₹2.4L / year"
                    required
                  />
                </div>
                <div className="admin-field">
                  <label htmlFor="col-fee-num">Annual fee (Lakhs, for budget math)</label>
                  <input
                    id="col-fee-num"
                    type="number"
                    step="0.1"
                    min={0}
                    max={100}
                    value={editingCollege.annualFeeLakhs}
                    onChange={(e) =>
                      setEditingCollege((prev) =>
                        prev ? { ...prev, annualFeeLakhs: Number(e.target.value) || 0 } : prev,
                      )
                    }
                    required
                  />
                </div>
                <div className="admin-field">
                  <label htmlFor="col-duration">Duration</label>
                  <input
                    id="col-duration"
                    value={editingCollege.duration}
                    onChange={(e) =>
                      setEditingCollege((prev) =>
                        prev ? { ...prev, duration: e.target.value } : prev,
                      )
                    }
                    required
                  />
                </div>
                <div className="admin-field">
                  <label htmlFor="col-acc">Accreditation</label>
                  <input
                    id="col-acc"
                    value={editingCollege.accreditation}
                    onChange={(e) =>
                      setEditingCollege((prev) =>
                        prev ? { ...prev, accreditation: e.target.value } : prev,
                      )
                    }
                    required
                  />
                </div>
                <div className="admin-field">
                  <label htmlFor="col-base">Base score (0–100)</label>
                  <input
                    id="col-base"
                    type="number"
                    min={0}
                    max={100}
                    value={editingCollege.baseScore}
                    onChange={(e) =>
                      setEditingCollege((prev) =>
                        prev ? { ...prev, baseScore: Number(e.target.value) || 0 } : prev,
                      )
                    }
                    required
                  />
                </div>
                <div className="admin-field">
                  <label htmlFor="col-tag">Default match badge</label>
                  <input
                    id="col-tag"
                    value={editingCollege.defaultTag}
                    onChange={(e) =>
                      setEditingCollege((prev) =>
                        prev ? { ...prev, defaultTag: e.target.value } : prev,
                      )
                    }
                    required
                  />
                </div>
                <div className="admin-field admin-span-2">
                  <label htmlFor="col-website">Official website URL (optional)</label>
                  <input
                    id="col-website"
                    type="url"
                    value={editingCollege.website}
                    onChange={(e) =>
                      setEditingCollege((prev) =>
                        prev ? { ...prev, website: e.target.value } : prev,
                      )
                    }
                    placeholder="https://www.college.edu"
                  />
                </div>
                <div className="admin-field admin-span-2">
                  <label htmlFor="col-image">Hero image URL or upload</label>
                  <div className="admin-inline-upload">
                    <input
                      id="col-image"
                      value={editingCollege.image}
                      onChange={(e) =>
                        setEditingCollege((prev) =>
                          prev ? { ...prev, image: e.target.value } : prev,
                        )
                      }
                      required
                    />
                    <label className="button-secondary admin-upload-label">
                      <Upload size={14} />
                      <span>{uploadingHero ? "Uploading…" : "Upload"}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        hidden
                        disabled={uploadingHero}
                        onChange={(e) => void handleHeroFileUploadInModal(e)}
                      />
                    </label>
                  </div>
                </div>
                <div className="admin-field admin-span-2">
                  <label>Key highlights (matched against quiz priorities)</label>
                  <div className="admin-check-grid">
                    {HIGHLIGHT_OPTIONS.map((tag) => {
                      const active = editingCollege.highlights.includes(tag);
                      return (
                        <label key={tag} className="admin-check-chip">
                          <input
                            type="checkbox"
                            checked={active}
                            onChange={() =>
                              setEditingCollege((prev) => {
                                if (!prev) return prev;
                                const next = active
                                  ? prev.highlights.filter((item) => item !== tag)
                                  : [...prev.highlights, tag];
                                return { ...prev, highlights: next };
                              })
                            }
                          />
                          <span>{tag}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
                <div className="admin-field admin-span-2">
                  <label htmlFor="col-overview">Campus overview</label>
                  <textarea
                    id="col-overview"
                    rows={3}
                    value={editingCollege.overview}
                    onChange={(e) =>
                      setEditingCollege((prev) =>
                        prev ? { ...prev, overview: e.target.value } : prev,
                      )
                    }
                    required
                  />
                </div>
                <label className="admin-toggle-row admin-span-2">
                  <input
                    type="checkbox"
                    checked={editingCollege.isPublished}
                    onChange={(e) =>
                      setEditingCollege((prev) =>
                        prev ? { ...prev, isPublished: e.target.checked } : prev,
                      )
                    }
                  />
                  <span>Published on public site</span>
                </label>

                {collegeError && (
                  <p className="admin-form-error admin-span-2" role="alert">
                    {collegeError}
                  </p>
                )}

                <div className="admin-modal-foot admin-span-2">
                  <button
                    type="button"
                    className="button-secondary"
                    onClick={() => setEditingCollege(null)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="button-primary" disabled={savingCollege}>
                    {savingCollege ? "Saving…" : "Save college"}
                  </button>
                </div>
              </form>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* ---- GALLERY PHOTO EDIT DIALOG ---- */}
      <Dialog.Root
        open={Boolean(editingGalleryPhoto)}
        onOpenChange={(open) => {
          if (!open) setEditingGalleryPhoto(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="adv-overlay" />
          <Dialog.Content className="admin-modal compact">
            <Dialog.Close className="adv-close" aria-label="Close photo editor">
              <X size={18} />
            </Dialog.Close>
            <Dialog.Title className="admin-modal-title">Edit gallery photo</Dialog.Title>
            {editingGalleryPhoto && (
              <form
                className="admin-modal-form single"
                onSubmit={(e) => void handleSaveEditedGalleryPhoto(e)}
              >
                <div className="admin-field">
                  <label htmlFor="gal-label">Label</label>
                  <input
                    id="gal-label"
                    value={editingGalleryPhoto.label}
                    onChange={(e) =>
                      setEditingGalleryPhoto((prev) =>
                        prev ? { ...prev, label: e.target.value } : prev,
                      )
                    }
                    required
                  />
                </div>
                <div className="admin-field">
                  <label htmlFor="gal-caption">Caption</label>
                  <textarea
                    id="gal-caption"
                    rows={2}
                    value={editingGalleryPhoto.caption}
                    onChange={(e) =>
                      setEditingGalleryPhoto((prev) =>
                        prev ? { ...prev, caption: e.target.value } : prev,
                      )
                    }
                    required
                  />
                </div>
                <div className="admin-field">
                  <label htmlFor="gal-url">Image URL</label>
                  <input
                    id="gal-url"
                    value={editingGalleryPhoto.imageUrl}
                    onChange={(e) =>
                      setEditingGalleryPhoto((prev) =>
                        prev ? { ...prev, imageUrl: e.target.value } : prev,
                      )
                    }
                    required
                  />
                </div>
                <div className="admin-modal-foot">
                  <button
                    type="button"
                    className="button-secondary"
                    onClick={() => setEditingGalleryPhoto(null)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="button-primary">
                    Save photo
                  </button>
                </div>
              </form>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* ---- QUIZ QUESTION EDITOR DIALOG ---- */}
      <Dialog.Root
        open={Boolean(editingQuestion)}
        onOpenChange={(open) => {
          if (!open) setEditingQuestion(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="adv-overlay" />
          <Dialog.Content className="admin-modal">
            <Dialog.Close className="adv-close" aria-label="Close question editor">
              <X size={18} />
            </Dialog.Close>
            <Dialog.Title className="admin-modal-title">
              Edit step 0{editingQuestion?.stepOrder ?? 1}
            </Dialog.Title>
            {editingQuestion && (
              <form className="admin-modal-form" onSubmit={(e) => void handleSaveQuestion(e)}>
                <div className="admin-field admin-span-2">
                  <label htmlFor="q-title">Question title</label>
                  <input
                    id="q-title"
                    value={editingQuestion.title}
                    onChange={(e) =>
                      setEditingQuestion((prev) =>
                        prev ? { ...prev, title: e.target.value } : prev,
                      )
                    }
                    required
                  />
                </div>
                <div className="admin-field admin-span-2">
                  <label htmlFor="q-desc">Helper description</label>
                  <input
                    id="q-desc"
                    value={editingQuestion.description}
                    onChange={(e) =>
                      setEditingQuestion((prev) =>
                        prev ? { ...prev, description: e.target.value } : prev,
                      )
                    }
                    required
                  />
                </div>
                <div className="admin-field admin-span-2">
                  <label htmlFor="q-aside">Side panel quote</label>
                  <input
                    id="q-aside"
                    value={editingQuestion.aside}
                    onChange={(e) =>
                      setEditingQuestion((prev) =>
                        prev ? { ...prev, aside: e.target.value } : prev,
                      )
                    }
                    required
                  />
                </div>
                <label className="admin-toggle-row admin-span-2">
                  <input
                    type="checkbox"
                    checked={editingQuestion.multi}
                    onChange={(e) =>
                      setEditingQuestion((prev) =>
                        prev ? { ...prev, multi: e.target.checked } : prev,
                      )
                    }
                  />
                  <span>Allow multiple option selection</span>
                </label>

                <div className="admin-field admin-span-2">
                  <label>Options ({editingQuestion.options.length})</label>
                  <div className="admin-chip-editor">
                    {editingQuestion.options.map((opt, idx) => (
                      <div key={`${opt}-${idx}`} className="admin-option-edit-row">
                        <input
                          value={opt}
                          onChange={(e) =>
                            setEditingQuestion((prev) => {
                              if (!prev) return prev;
                              const next = [...prev.options];
                              next[idx] = e.target.value;
                              return { ...prev, options: next };
                            })
                          }
                        />
                        <button
                          type="button"
                          className="admin-icon-btn danger"
                          aria-label={`Remove option ${opt}`}
                          disabled={editingQuestion.options.length <= 2}
                          onClick={() =>
                            setEditingQuestion((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    options: prev.options.filter((_, i) => i !== idx),
                                  }
                                : prev,
                            )
                          }
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                    <div className="admin-inline-upload">
                      <input
                        placeholder="Add new option…"
                        value={newOptionInput}
                        onChange={(e) => setNewOptionInput(e.target.value)}
                      />
                      <button
                        type="button"
                        className="button-secondary"
                        onClick={() => {
                          const trimmed = newOptionInput.trim();
                          if (!trimmed) return;
                          setEditingQuestion((prev) =>
                            prev ? { ...prev, options: [...prev.options, trimmed] } : prev,
                          );
                          setNewOptionInput("");
                        }}
                      >
                        Add option
                      </button>
                    </div>
                  </div>
                </div>

                <div className="admin-field admin-span-2">
                  <label>Side panel image URLs ({editingQuestion.images.length})</label>
                  <div className="admin-chip-editor">
                    {editingQuestion.images.map((imgUrl, idx) => (
                      <div key={`${imgUrl}-${idx}`} className="admin-option-edit-row">
                        <input
                          value={imgUrl}
                          onChange={(e) =>
                            setEditingQuestion((prev) => {
                              if (!prev) return prev;
                              const next = [...prev.images];
                              next[idx] = e.target.value;
                              return { ...prev, images: next };
                            })
                          }
                        />
                        <button
                          type="button"
                          className="admin-icon-btn danger"
                          aria-label="Remove side image"
                          disabled={editingQuestion.images.length <= 1}
                          onClick={() =>
                            setEditingQuestion((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    images: prev.images.filter((_, i) => i !== idx),
                                  }
                                : prev,
                            )
                          }
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                    <div className="admin-inline-upload">
                      <input
                        placeholder="Add image URL (https://... or /assets/...)"
                        value={newSideImageInput}
                        onChange={(e) => setNewSideImageInput(e.target.value)}
                      />
                      <button
                        type="button"
                        className="button-secondary"
                        onClick={() => {
                          const trimmed = newSideImageInput.trim();
                          if (!trimmed) return;
                          setEditingQuestion((prev) =>
                            prev ? { ...prev, images: [...prev.images, trimmed] } : prev,
                          );
                          setNewSideImageInput("");
                        }}
                      >
                        Add image
                      </button>
                    </div>
                  </div>
                </div>

                {questionError && (
                  <p className="admin-form-error admin-span-2" role="alert">
                    {questionError}
                  </p>
                )}

                <div className="admin-modal-foot admin-span-2">
                  <button
                    type="button"
                    className="button-secondary"
                    onClick={() => setEditingQuestion(null)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="button-primary" disabled={savingQuestion}>
                    {savingQuestion ? "Saving…" : "Save question"}
                  </button>
                </div>
              </form>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* ---- ENQUIRY DETAIL MODAL ---- */}
      <Dialog.Root
        open={Boolean(selectedEnquiry)}
        onOpenChange={(open) => {
          if (!open) setSelectedEnquiry(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="adv-overlay" />
          <Dialog.Content className="admin-modal compact">
            <Dialog.Close className="adv-close" aria-label="Close enquiry detail">
              <X size={18} />
            </Dialog.Close>
            <Dialog.Title className="admin-modal-title">
              {selectedEnquiry?.name ?? "Enquiry"}
            </Dialog.Title>
            {selectedEnquiry && (
              <div className="admin-enquiry-detail">
                <dl className="admin-dl">
                  <div>
                    <dt>Phone</dt>
                    <dd>{selectedEnquiry.phone}</dd>
                  </div>
                  <div>
                    <dt>Email</dt>
                    <dd>{selectedEnquiry.email || "Not provided"}</dd>
                  </div>
                  <div>
                    <dt>Interested in</dt>
                    <dd>{selectedEnquiry.interest || "Not specified"}</dd>
                  </div>
                  <div>
                    <dt>College viewed</dt>
                    <dd>{selectedEnquiry.college || "General guidance"}</dd>
                  </div>
                </dl>
                {selectedEnquiry.message && (
                  <div className="admin-enquiry-block">
                    <strong>Message</strong>
                    <p>{selectedEnquiry.message}</p>
                  </div>
                )}
                {selectedEnquiry.quizAnswers &&
                  Object.keys(selectedEnquiry.quizAnswers).length > 0 && (
                    <div className="admin-enquiry-block">
                      <strong>Recorded quiz answers</strong>
                      <ul>
                        {Object.entries(selectedEnquiry.quizAnswers).map(([q, ans]) => (
                          <li key={q}>
                            <span>{q}:</span> {ans}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                <div className="admin-modal-foot">
                  <a
                    className="button-secondary"
                    href={`tel:${selectedEnquiry.phone.replace(/\s+/g, "")}`}
                  >
                    <ExternalLink size={14} />
                    <span>Call student</span>
                  </a>
                  <button
                    type="button"
                    className="button-primary"
                    onClick={() => setSelectedEnquiry(null)}
                  >
                    Done
                  </button>
                </div>
              </div>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* ---- CONFIRM DELETE DIALOGS ---- */}
      <Dialog.Root
        open={Boolean(
          deleteCollegeTarget || deleteGalleryTarget || deleteQuestionTarget || deleteEnquiryTarget,
        )}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteCollegeTarget(null);
            setDeleteGalleryTarget(null);
            setDeleteQuestionTarget(null);
            setDeleteEnquiryTarget(null);
          }
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="adv-overlay" />
          <Dialog.Content className="admin-modal compact">
            <Dialog.Title className="admin-modal-title">Confirm deletion</Dialog.Title>
            <p className="admin-confirm-copy">
              {deleteCollegeTarget
                ? `Delete "${deleteCollegeTarget.name}" and its gallery photos? This cannot be undone.`
                : deleteGalleryTarget
                  ? `Remove "${deleteGalleryTarget.label}" from the campus gallery?`
                  : deleteQuestionTarget
                    ? `Delete question "${deleteQuestionTarget.title}" from the discovery quiz?`
                    : deleteEnquiryTarget
                      ? `Delete enquiry from "${deleteEnquiryTarget.name}"?`
                      : ""}
            </p>
            <div className="admin-modal-foot">
              <button
                type="button"
                className="button-secondary"
                onClick={() => {
                  setDeleteCollegeTarget(null);
                  setDeleteGalleryTarget(null);
                  setDeleteQuestionTarget(null);
                  setDeleteEnquiryTarget(null);
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                className="admin-danger-btn"
                onClick={() => {
                  if (deleteCollegeTarget) void confirmDeleteCollege();
                  else if (deleteGalleryTarget) void confirmDeleteGalleryPhoto();
                  else if (deleteQuestionTarget) void confirmDeleteQuestion();
                  else if (deleteEnquiryTarget) void confirmDeleteEnquiry();
                }}
              >
                Delete
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
