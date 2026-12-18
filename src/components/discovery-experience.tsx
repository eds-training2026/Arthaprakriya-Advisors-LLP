import * as Dialog from "@radix-ui/react-dialog";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Heart,
  Images,
  MapPin,
  Maximize2,
  Menu,
  Pause,
  Play,
  Scale,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import campusVideoPosterAsset from "@/assets/campus-students-walking-poster.webp.asset.json";
import campusVideoAsset from "@/assets/campus-students-walking.mp4.asset.json";
import campusAsset from "@/assets/college-campus.webp.asset.json";
import { useAdvisorForm } from "@/components/advisor-form";
import { BrandLockup } from "@/components/brand-lockup";
import { ButterflyMark } from "@/components/butterfly-mark";
import { DEFAULT_SCORING_CONFIG } from "@/lib/admin-schema";
import { getPublicCatalog } from "@/lib/catalog.functions";
import {
  colleges as defaultColleges,
  getPersonalizedMatches,
  questions as defaultQuestions,
  type CollegeProfile,
  type QuizQuestion,
} from "@/lib/colleges";

type Screen = "home" | "quiz" | "loading" | "results" | "directory" | "details";
type ReturnScreen = "results" | "directory";
type Answers = Record<number, string | string[]>;

const SAVED_STORAGE_KEY = "arthaprakriya_saved_colleges";

const loadMessages = [
  "Understanding your goals",
  "Shortlisting relevant courses",
  "Finding colleges that fit",
];

const marqueeItems = [
  "Admissions guidance open for 2027",
  "Find colleges matched to your stream, city & annual budget",
  "Compare tuition, courses & campus galleries side by side",
  "Shortlist & save favourite colleges for quick review",
  "Speak 1-on-1 with an Arthaprakriya education advisor",
];

// The quiz's right-hand panel plays a campus video first, then local photos that drift and cross-fade.
function AsideReel({ images, playing }: { images: string[]; playing: boolean }) {
  const [index, setIndex] = useState(0);
  const videoRef = useRef<HTMLVideoElement>(null);
  const total = images.length + 1;
  const onVideo = index === 0;

  useEffect(() => {
    const video = videoRef.current;
    if (!playing) {
      video?.pause();
      return;
    }
    if (onVideo) {
      video?.play().catch(() => undefined);
      const fallback = window.setTimeout(() => setIndex(1), 12000);
      return () => window.clearTimeout(fallback);
    }
    const timeout = window.setTimeout(() => {
      const nextIndex = (index + 1) % total;
      if (nextIndex === 0 && video) video.currentTime = 0;
      setIndex(nextIndex);
    }, 6000);
    return () => window.clearTimeout(timeout);
  }, [playing, onVideo, index, total]);

  return (
    <div className={`aside-reel ${playing ? "" : "paused"}`}>
      <video
        ref={videoRef}
        className={onVideo ? "active" : ""}
        src={campusVideoAsset.url}
        poster={campusVideoPosterAsset.url}
        muted
        playsInline
        preload="auto"
        aria-label="Students walking through a university campus"
        onEnded={() => setIndex(1)}
      />
      {images.map((src, i) => (
        <img
          key={`${src}-${i}`}
          src={src}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          className={`${i + 1 === index ? "active" : ""} ${i % 2 === 0 ? "drift-a" : "drift-b"}`}
        />
      ))}
    </div>
  );
}

export function DiscoveryExperience() {
  const [screen, setScreen] = useState<Screen>("home");
  const [returnScreen, setReturnScreen] = useState<ReturnScreen>("directory");
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [preferredSubject, setPreferredSubject] = useState("");
  const [selectedCollegeId, setSelectedCollegeId] = useState<string>(defaultColleges[0]?.id ?? "");
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [comparedIds, setComparedIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [websiteModalCollege, setWebsiteModalCollege] = useState<CollegeProfile | null>(null);
  const [galleryIndex, setGalleryIndex] = useState<number | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [enquired, setEnquired] = useState(false);
  const [search, setSearch] = useState("");
  const [locationFilter, setLocationFilter] = useState("All locations");
  const [disciplineFilter, setDisciplineFilter] = useState("All disciplines");
  const [savedOnly, setSavedOnly] = useState(false);
  const [loadingLine, setLoadingLine] = useState(0);
  const [reelPlaying, setReelPlaying] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const touchStartXRef = useRef<number | null>(null);
  const openAdvisorForm = useAdvisorForm();

  const fetchCatalog = useServerFn(getPublicCatalog);
  const { data: catalogData } = useQuery({
    queryKey: ["public-catalog"],
    queryFn: () => fetchCatalog(),
    staleTime: 30_000,
  });

  const colleges: CollegeProfile[] = useMemo(() => {
    if (!catalogData?.colleges?.length) return defaultColleges;
    return catalogData.colleges.map((item) => ({
      id: item.id,
      name: item.name,
      city: item.city,
      location: item.location,
      discipline: item.discipline,
      course: item.course,
      fee: item.fee,
      annualFeeLakhs: item.annualFeeLakhs,
      duration: item.duration,
      accreditation: item.accreditation,
      highlights: item.highlights,
      overview: item.overview,
      defaultTag: item.defaultTag,
      baseScore: item.baseScore,
      image: item.image,
      website: item.website,
      isPublished: item.isPublished,
      gallery: item.gallery.map((photo) => ({
        src: photo.imageUrl,
        label: photo.label,
        caption: photo.caption,
      })),
    }));
  }, [catalogData]);

  const questions: QuizQuestion[] = useMemo(() => {
    if (!catalogData?.questions?.length) return defaultQuestions;
    return catalogData.questions;
  }, [catalogData]);

  const scoringConfig = catalogData?.scoringConfig ?? DEFAULT_SCORING_CONFIG;

  const locations = useMemo(() => {
    const unique = Array.from(new Set(colleges.map((college) => college.city))).sort();
    return ["All locations", ...unique];
  }, [colleges]);

  const disciplines = useMemo(() => {
    const unique = Array.from(new Set(colleges.map((college) => college.discipline))).sort();
    return ["All disciplines", ...unique];
  }, [colleges]);

  // Hydrate saved shortlist from localStorage after mount.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(SAVED_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const valid = parsed.filter(
          (id): id is string => typeof id === "string" && colleges.some((c) => c.id === id),
        );
        setSavedIds(valid);
      }
    } catch {
      // Ignore storage errors in private browsing.
    }
  }, [colleges]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(savedIds));
    } catch {
      // Ignore storage errors.
    }
  }, [savedIds]);

  useEffect(() => {
    setReelPlaying(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  // Wire Cmd/Ctrl+K shortcut to focus directory search.
  useEffect(() => {
    if (screen !== "directory") return;
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [screen]);

  useEffect(() => {
    if (screen !== "loading") return;
    const interval = window.setInterval(
      () => setLoadingLine((line) => (line + 1) % loadMessages.length),
      850,
    );
    const timeout = window.setTimeout(() => setScreen("results"), 2700);
    return () => {
      window.clearInterval(interval);
      window.clearTimeout(timeout);
    };
  }, [screen]);

  useEffect(() => {
    if (screen !== "details") setGalleryIndex(null);
  }, [screen]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [screen, step]);

  const answerSummary = () => {
    const summary: Record<string, string> = {};
    questions.forEach((question, index) => {
      const answer = answers[index];
      if (answer && answer.length) {
        summary[question.title] = Array.isArray(answer) ? answer.join(", ") : answer;
      }
    });
    if (preferredSubject.trim()) {
      summary["Preferred course or subject"] = preferredSubject.trim();
    }
    return summary;
  };

  const talkToAdvisor = (college?: string) => {
    setMobileMenuOpen(false);
    openAdvisorForm({
      quizAnswers: answerSummary(),
      ...(college ? { college, onSubmitted: () => setEnquired(true) } : {}),
    });
  };

  const startQuiz = (fromBeginning = false) => {
    setMobileMenuOpen(false);
    if (fromBeginning) {
      setStep(0);
    } else {
      const firstUnanswered = questions.findIndex((_, index) => {
        const value = answers[index];
        return !value || (Array.isArray(value) && value.length === 0);
      });
      setStep(firstUnanswered === -1 ? 0 : firstUnanswered);
    }
    setScreen("quiz");
  };

  const openDirectory = (onlySaved = false) => {
    setMobileMenuOpen(false);
    setSavedOnly(onlySaved);
    setScreen("directory");
  };

  const selectOption = (option: string) => {
    const current = answers[step];
    if (questions[step]?.multi) {
      const values = Array.isArray(current) ? current : [];
      setAnswers({
        ...answers,
        [step]: values.includes(option)
          ? values.filter((item) => item !== option)
          : [...values, option],
      });
    } else {
      setAnswers({ ...answers, [step]: option });
    }
  };

  const next = () => {
    if (step < questions.length - 1) setStep(step + 1);
    else {
      setLoadingLine(0);
      setScreen("loading");
    }
  };

  const toggleSaved = (id: string) =>
    setSavedIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );

  const toggleCompare = (id: string) =>
    setComparedIds((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id);
      if (current.length >= 3) return [...current.slice(1), id];
      return [...current, id];
    });

  const openDetails = (id: string, source: ReturnScreen) => {
    setMobileMenuOpen(false);
    setSelectedCollegeId(id);
    setReturnScreen(source);
    setEnquired(false);
    setGalleryIndex(null);
    setScreen("details");
  };

  const goHome = () => {
    setMobileMenuOpen(false);
    setScreen("home");
  };

  const resetDirectoryFilters = () => {
    setSearch("");
    setLocationFilter("All locations");
    setDisciplineFilter("All disciplines");
    setSavedOnly(false);
  };

  const matchedColleges = useMemo(
    () => getPersonalizedMatches(answers, preferredSubject, colleges, scoringConfig),
    [answers, preferredSubject, colleges, scoringConfig],
  );

  const visibleColleges = useMemo(
    () =>
      colleges.filter((college) => {
        const query =
          `${college.name} ${college.location} ${college.course} ${college.discipline} ${college.highlights.join(" ")}`.toLowerCase();
        const matchesSearch = query.includes(search.trim().toLowerCase());
        const matchesLocation =
          locationFilter === "All locations" || college.city === locationFilter;
        const matchesDiscipline =
          disciplineFilter === "All disciplines" || college.discipline === disciplineFilter;
        const matchesSaved = !savedOnly || savedIds.includes(college.id);
        return matchesSearch && matchesLocation && matchesDiscipline && matchesSaved;
      }),
    [colleges, search, locationFilter, disciplineFilter, savedOnly, savedIds],
  );

  const comparedColleges = useMemo(
    () =>
      comparedIds
        .map((id) => {
          const matched = matchedColleges.find((item) => item.id === id);
          if (matched) return matched;
          const profile = colleges.find((item) => item.id === id);
          if (!profile) return undefined;
          return {
            ...profile,
            matchScore: profile.baseScore,
            match: `${profile.baseScore}%`,
            tag: profile.defaultTag,
          };
        })
        .filter((item): item is NonNullable<typeof item> => Boolean(item)),
    [comparedIds, matchedColleges, colleges],
  );

  const activeNav =
    screen === "home"
      ? "home"
      : screen === "results"
        ? "discover"
        : screen === "directory" && savedOnly
          ? "saved"
          : "colleges";

  const renderStickyHeader = () => (
    <>
      <header className="site-header">
        <div className="site-header-inner">
          <BrandLockup onClick={goHome} />

          <nav className="desktop-nav" aria-label="Primary navigation">
            <button
              type="button"
              className={`nav-link ${activeNav === "home" ? "active" : ""}`}
              onClick={goHome}
            >
              Home
            </button>
            <button
              type="button"
              className={`nav-link ${activeNav === "discover" ? "active" : ""}`}
              onClick={() => startQuiz(false)}
            >
              Find matches
            </button>
            <button
              type="button"
              className={`nav-link ${activeNav === "colleges" ? "active" : ""}`}
              onClick={() => openDirectory(false)}
            >
              Colleges
            </button>
            <button
              type="button"
              className={`nav-link ${activeNav === "saved" ? "active" : ""}`}
              onClick={() => openDirectory(true)}
            >
              Saved{savedIds.length > 0 ? ` (${savedIds.length})` : ""}
            </button>
          </nav>

          <div className="header-actions">
            <button
              type="button"
              className="button-primary header-cta"
              onClick={() => talkToAdvisor()}
            >
              <span>Talk to an advisor</span>
              <ArrowUpRight size={15} />
            </button>
            <button
              type="button"
              className="mobile-menu"
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((open) => !open)}
            >
              {mobileMenuOpen ? <X size={21} /> : <Menu size={21} />}
            </button>
          </div>
        </div>

        <div
          className={`mobile-nav-drawer ${mobileMenuOpen ? "open" : ""}`}
          aria-hidden={!mobileMenuOpen}
        >
          <div className="mobile-nav-drawer-inner">
            <nav className="mobile-nav-panel" aria-label="Mobile navigation">
              <button
                type="button"
                className={activeNav === "home" ? "active" : ""}
                onClick={goHome}
              >
                <span>Home</span>
                <ArrowRight size={16} />
              </button>
              <button
                type="button"
                className={activeNav === "discover" ? "active" : ""}
                onClick={() => startQuiz(false)}
              >
                <span>Help me find my college</span>
                <ArrowRight size={16} />
              </button>
              <button
                type="button"
                className={activeNav === "colleges" ? "active" : ""}
                onClick={() => openDirectory(false)}
              >
                <span>Explore colleges</span>
                <ArrowUpRight size={16} />
              </button>
              <button
                type="button"
                className={activeNav === "saved" ? "active" : ""}
                onClick={() => openDirectory(true)}
              >
                <span>Saved shortlist{savedIds.length > 0 ? ` (${savedIds.length})` : ""}</span>
                <Heart size={16} />
              </button>
              <button type="button" className="mobile-nav-cta" onClick={() => talkToAdvisor()}>
                <span>Talk to an advisor</span>
                <ArrowUpRight size={16} />
              </button>
            </nav>
          </div>
        </div>
      </header>

      <div className="announcement-marquee" role="region" aria-label="Admissions announcements">
        <div className="announcement-track">
          <div className="announcement-group">
            {marqueeItems.map((item) => (
              <span key={item} className="announcement-item">
                {item}
              </span>
            ))}
          </div>
          <div className="announcement-group" aria-hidden="true">
            {marqueeItems.map((item) => (
              <span key={`dup-${item}`} className="announcement-item">
                {item}
              </span>
            ))}
          </div>
        </div>
      </div>
    </>
  );

  const renderCompareTray = () => {
    if (comparedColleges.length === 0) return null;
    return (
      <div className="compare-tray" role="region" aria-label="Selected colleges for comparison">
        <div className="compare-tray-info">
          <Scale size={16} />
          <span>
            <strong>{comparedColleges.length}</strong>{" "}
            {comparedColleges.length === 1 ? "college" : "colleges"} selected
          </span>
        </div>
        <div className="compare-tray-actions">
          <button type="button" className="compare-clear" onClick={() => setComparedIds([])}>
            Clear
          </button>
          <button
            type="button"
            className="button-primary compare-launch"
            onClick={() => setCompareOpen(true)}
          >
            Compare ({comparedColleges.length}) <ArrowRight size={14} />
          </button>
        </div>
      </div>
    );
  };

  const compareModal = (
    <Dialog.Root open={compareOpen} onOpenChange={setCompareOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="adv-overlay" />
        <Dialog.Content className="adv-dialog compare-dialog">
          <Dialog.Close className="adv-close" aria-label="Close comparison">
            <X size={18} />
          </Dialog.Close>
          <span className="adv-kicker">Side-by-side comparison</span>
          <Dialog.Title className="adv-title">
            Compare your <em>shortlist.</em>
          </Dialog.Title>
          <Dialog.Description className="adv-desc">
            Review courses, fees, locations, and key highlights together. Profiles are illustrative
            for guidance.
          </Dialog.Description>
          <div className="compare-grid">
            {comparedColleges.map((college) => (
              <article key={college.id} className="compare-col">
                <div className="compare-col-head">
                  <span className="compare-match">{college.match} match</span>
                  <button
                    type="button"
                    className="compare-remove"
                    aria-label={`Remove ${college.name} from comparison`}
                    onClick={() => toggleCompare(college.id)}
                  >
                    <X size={14} />
                  </button>
                </div>
                <h3>{college.name}</h3>
                <dl className="compare-specs">
                  <div>
                    <dt>Discipline</dt>
                    <dd>{college.discipline}</dd>
                  </div>
                  <div>
                    <dt>Programme</dt>
                    <dd>{college.course}</dd>
                  </div>
                  <div>
                    <dt>Location</dt>
                    <dd>{college.location}</dd>
                  </div>
                  <div>
                    <dt>Est. annual tuition</dt>
                    <dd>{college.fee}</dd>
                  </div>
                  <div>
                    <dt>Duration</dt>
                    <dd>{college.duration}</dd>
                  </div>
                  <div>
                    <dt>Key highlight</dt>
                    <dd>{college.tag}</dd>
                  </div>
                </dl>
                <div className="compare-col-actions">
                  <button
                    type="button"
                    className="button-secondary"
                    onClick={() => {
                      setCompareOpen(false);
                      openDetails(college.id, screen === "results" ? "results" : "directory");
                    }}
                  >
                    View profile <ArrowUpRight size={14} />
                  </button>
                  <button
                    type="button"
                    className="button-primary"
                    onClick={() => {
                      setCompareOpen(false);
                      talkToAdvisor(college.name);
                    }}
                  >
                    Ask advisor <ArrowRight size={14} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );

  if (screen === "home") {
    return (
      <div className="page-shell">
        {renderStickyHeader()}
        <main className="home-shell">
          <section className="home-grid">
            <div className="home-copy">
              <p className="eyebrow">Thoughtful admission guidance</p>
              <h1>
                Find the college
                <br />
                that <em>shapes</em>
                <br />
                your future.
              </h1>
              <p className="home-lede">
                Discover universities and programmes tailored to your academic interests, preferred
                cities, and annual tuition budget.
              </p>
              <div className="hero-actions">
                <button type="button" className="button-primary" onClick={() => startQuiz(false)}>
                  Help me find my college <ArrowRight size={17} />
                </button>
                <button
                  type="button"
                  className="button-secondary"
                  onClick={() => openDirectory(false)}
                >
                  Explore colleges <ArrowUpRight size={16} />
                </button>
              </div>
              <button type="button" className="advisor-note" onClick={() => talkToAdvisor()}>
                <span className="advisor-avatar" aria-hidden="true">
                  <GraduationCap size={18} />
                </span>
                <span className="advisor-note-copy">
                  <strong>Speak with an education counsellor</strong>
                  <small>Clear, personal guidance from shortlist to first day on campus.</small>
                </span>
                <ArrowRight className="note-arrow" size={16} />
              </button>
            </div>

            <div className="hero-visual">
              <img
                src={campusAsset.url}
                alt="Students walking through a contemporary university campus"
                width={1280}
                height={800}
                fetchPriority="high"
                referrerPolicy="no-referrer"
              />
              <div className="hero-shade" />
              <div className="visual-caption">
                <span>Your future, in focus</span>
                <p>
                  More than a college.
                  <br />A place to become.
                </p>
              </div>
            </div>
          </section>

          <section className="how-row" aria-labelledby="how-it-works-title">
            <div className="how-title">
              <p className="eyebrow">A simple way forward</p>
              <h2 id="how-it-works-title">How it works</h2>
            </div>
            <div className="how-steps">
              {(
                [
                  [
                    "01",
                    "Share your goals",
                    "Answer six quick questions about study area and budget.",
                  ],
                  [
                    "02",
                    "Review your matches",
                    "See shortlisted colleges ranked around your preferences.",
                  ],
                  [
                    "03",
                    "Compare clearly",
                    "Inspect tuition, programmes, and campus highlights side by side.",
                  ],
                  [
                    "04",
                    "Get personal support",
                    "Connect directly with an Arthaprakriya counsellor.",
                  ],
                ] as const
              ).map(([number, title, detail]) => (
                <article key={number} className="how-step">
                  <span className="how-step-num">{number}</span>
                  <div>
                    <h3>{title}</h3>
                    <p>{detail}</p>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <footer className="home-footer">
            <span className="footer-brand">
              <span className="footer-brand-mark" aria-hidden="true">
                <ButterflyMark />
              </span>
              Arthaprakriya Advisors LLP
            </span>
            <span className="footer-meta-links">
              <span>Personal guidance for better educational choices</span>
              <Link to="/admin" className="footer-admin-link">
                Admin portal
              </Link>
            </span>
          </footer>
        </main>
      </div>
    );
  }

  if (screen === "quiz") {
    const q = questions[step];
    if (!q) return null;
    const active = answers[step];
    const isSelected = (option: string) =>
      Array.isArray(active) ? active.includes(option) : active === option;

    return (
      <main className="quiz-shell">
        <section className="quiz-main">
          <header className="quiz-top">
            <BrandLockup compact onClick={goHome} />
            <div className="quiz-progress">
              <span>
                Step {step + 1} of {questions.length}
              </span>
              <div className="progress-track" aria-hidden="true">
                {questions.map((_, i) => (
                  <i key={i} className={i <= step ? "filled" : ""} />
                ))}
              </div>
            </div>
            <button type="button" className="exit-button" onClick={goHome}>
              <span>Save &amp; exit</span>
              <X size={17} />
            </button>
          </header>

          <div className="question-wrap">
            <p className="question-kicker">
              Question 0{step + 1} of 0{questions.length}
            </p>
            <h1 key={step}>{q.title}</h1>
            <p className="question-desc">
              {q.description}
              {q.multi ? " (Select all that apply.)" : ""}
            </p>
            <div
              className="option-grid"
              role={q.multi ? "group" : "radiogroup"}
              aria-label={q.title}
            >
              {q.options.map((option, index) => (
                <button
                  type="button"
                  key={option}
                  className={`choice ${isSelected(option) ? "selected" : ""}`}
                  aria-pressed={isSelected(option)}
                  onClick={() => selectOption(option)}
                >
                  <span className="choice-number">0{index + 1}</span>
                  <span className="choice-label">{option}</span>
                  <span className={`choice-check ${q.multi ? "multi" : ""}`} aria-hidden="true">
                    {isSelected(option) ? <Check size={14} /> : null}
                  </span>
                </button>
              ))}
            </div>
            {step === 3 && active && (
              <div className="qualification-extra">
                <label htmlFor="field">
                  Preferred course or subject <span>Optional</span>
                </label>
                <input
                  id="field"
                  value={preferredSubject}
                  onChange={(event) => setPreferredSubject(event.target.value)}
                  placeholder="e.g. Computer Science, Psychology, Finance"
                  maxLength={120}
                />
              </div>
            )}
            <div className="quiz-controls">
              <button
                type="button"
                className="back-button"
                onClick={() => (step === 0 ? goHome() : setStep(step - 1))}
              >
                <ArrowLeft size={16} /> Back
              </button>
              <span className="answer-hint">
                {q.multi ? "Select all that apply" : "Choose one option to continue"}
              </span>
              <button
                type="button"
                className="button-primary next-button"
                disabled={!active || (Array.isArray(active) && active.length === 0)}
                onClick={next}
              >
                {step === questions.length - 1 ? "See my matches" : "Continue"}{" "}
                <ArrowRight size={16} />
              </button>
            </div>
          </div>

          <div className="quiz-bottom">
            <span>Your preferences remain private</span>
            <button type="button" onClick={() => talkToAdvisor()}>
              Need help? Talk to an advisor
            </button>
          </div>
        </section>

        <aside className="quiz-aside" key={step}>
          <AsideReel images={q.images} playing={reelPlaying} />
          <div className="aside-shade" />
          <div className="aside-copy">
            <span className="aside-icon" aria-hidden="true">
              <Sparkles size={17} />
            </span>
            <h2>{q.aside}</h2>
            <p>A calmer, clearer way to shortlist institutions where you can thrive.</p>
          </div>
          <button
            type="button"
            className="aside-toggle"
            onClick={() => setReelPlaying((value) => !value)}
            aria-label={reelPlaying ? "Pause video and photos" : "Play video and photos"}
          >
            {reelPlaying ? <Pause size={13} /> : <Play size={13} />}
            <span>{reelPlaying ? "Pause" : "Play"}</span>
          </button>
        </aside>
      </main>
    );
  }

  if (screen === "loading") {
    return (
      <main className="loading-screen">
        <div className="loading-brand">
          <span className="brand-mark" aria-hidden="true">
            <ButterflyMark />
          </span>
          <span>Arthaprakriya</span>
        </div>
        <div className="loading-center">
          <div className="orbit" aria-hidden="true">
            <span />
            <span />
            <span />
            <GraduationCap size={27} />
          </div>
          <p className="eyebrow">Building your shortlist</p>
          <h1>
            Finding your
            <br />
            <em>college matches.</em>
          </h1>
          <p>Comparing your goals, budget, and preferred locations.</p>
          <div className="loading-progress" aria-hidden="true">
            <i />
          </div>
          <div className="loading-message" role="status" aria-live="polite">
            {loadMessages[loadingLine]}
          </div>
        </div>
      </main>
    );
  }

  if (screen === "results") {
    const preferenceCount = Object.keys(answers).length + (preferredSubject.trim() ? 1 : 0);

    return (
      <div className={`page-shell ${comparedColleges.length ? "has-compare-tray" : ""}`}>
        {renderStickyHeader()}
        <main className="results-shell">
          <div className="results-heading">
            <div>
              <p className="eyebrow">
                <CheckCircle2 size={14} /> Personalized shortlist ready
              </p>
              <h1>
                Your college matches
                <br />
                <em>are ready.</em>
              </h1>
              <p>
                Ranked from your responses across programme fit, campus setting, and annual tuition
                range.
              </p>
            </div>
            <div className="match-summary">
              <div className="match-summary-icon" aria-hidden="true">
                <Sparkles size={17} />
              </div>
              <div>
                <strong>{preferenceCount} preferences applied</strong>
                <small>Sample profiles for discovery guidance</small>
              </div>
              <button
                type="button"
                className="button-secondary refine-btn"
                onClick={() => startQuiz(true)}
              >
                Refine <ArrowRight size={14} />
              </button>
            </div>
          </div>

          <div className="section-meta-bar">
            <span>Recommended institutions</span>
            <span>{matchedColleges.length} matches</span>
          </div>

          <section className="college-grid">
            {matchedColleges.map((college) => {
              const isSaved = savedIds.includes(college.id);
              const isCompared = comparedIds.includes(college.id);
              return (
                <article className="college-card" key={college.id}>
                  <div className="college-image">
                    <img
                      src={college.image}
                      alt={`${college.name} campus`}
                      loading="lazy"
                      width={700}
                      height={467}
                      referrerPolicy="no-referrer"
                    />
                    <span className="match-badge">{college.match} match</span>
                    <button
                      type="button"
                      className={`save-button ${isSaved ? "saved" : ""}`}
                      aria-label={
                        isSaved ? `Remove ${college.name} from saved` : `Save ${college.name}`
                      }
                      aria-pressed={isSaved}
                      onClick={() => toggleSaved(college.id)}
                    >
                      <Heart size={17} fill={isSaved ? "currentColor" : "none"} />
                    </button>
                  </div>
                  <div className="college-content">
                    <p className="college-tag">{college.tag}</p>
                    <h2>{college.name}</h2>
                    <div className="college-meta">
                      <span>
                        <MapPin size={14} />
                        {college.location}
                      </span>
                      <span>
                        <BookOpen size={14} />
                        {college.course}
                      </span>
                    </div>
                    <div className="college-bottom">
                      <div>
                        <small>Est. annual tuition</small>
                        <strong>{college.fee}</strong>
                      </div>
                      <button
                        type="button"
                        className="arrow-link"
                        onClick={() => openDetails(college.id, "results")}
                        aria-label={`View ${college.name}`}
                      >
                        <ArrowUpRight size={18} />
                      </button>
                    </div>
                    <div className="card-footer-action">
                      <button
                        type="button"
                        className={`compare-button ${isCompared ? "active" : ""}`}
                        aria-pressed={isCompared}
                        onClick={() => toggleCompare(college.id)}
                      >
                        {isCompared ? <Check size={14} /> : <span className="empty-check" />}
                        <span>{isCompared ? "Selected to compare" : "Add to compare"}</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>

          <div className="results-foot">
            <span>Illustrative sample profiles · Fees are approximate</span>
            <button type="button" className="button-primary" onClick={() => openDirectory(false)}>
              Browse all colleges <ArrowRight size={15} />
            </button>
          </div>
        </main>

        {renderCompareTray()}
        {compareModal}
      </div>
    );
  }

  if (screen === "directory") {
    return (
      <div className={`page-shell ${comparedColleges.length ? "has-compare-tray" : ""}`}>
        {renderStickyHeader()}
        <main className="directory-shell">
          <section className="directory-heading">
            <p className="eyebrow">Explore at your own pace</p>
            <h1>
              Find a place to
              <br />
              <em>call your own.</em>
            </h1>
            <p>
              Search and filter institutions by city, study area, or your saved shortlist to compare
              programmes and tuition.
            </p>
          </section>

          <div className="directory-tools">
            <label className="search-field">
              <Search size={17} />
              <input
                ref={searchInputRef}
                aria-label="Search colleges or courses"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search colleges, courses, or cities"
              />
              <kbd>⌘K</kbd>
            </label>
            <label className="filter-select">
              <select
                aria-label="Filter by location"
                value={locationFilter}
                onChange={(event) => setLocationFilter(event.target.value)}
              >
                {locations.map((location) => (
                  <option key={location}>{location}</option>
                ))}
              </select>
              <ChevronDown size={15} />
            </label>
            <label className="filter-select">
              <select
                aria-label="Filter by discipline"
                value={disciplineFilter}
                onChange={(event) => setDisciplineFilter(event.target.value)}
              >
                {disciplines.map((discipline) => (
                  <option key={discipline}>{discipline}</option>
                ))}
              </select>
              <ChevronDown size={15} />
            </label>
            <button
              type="button"
              className={`filter-saved-toggle ${savedOnly ? "active" : ""}`}
              aria-pressed={savedOnly}
              onClick={() => setSavedOnly((value) => !value)}
            >
              <Heart size={14} fill={savedOnly ? "currentColor" : "none"} />
              <span>Saved{savedIds.length > 0 ? ` (${savedIds.length})` : ""}</span>
            </button>
            <span className="directory-count">
              {visibleColleges.length} {visibleColleges.length === 1 ? "college" : "colleges"}
            </span>
          </div>

          <section className="directory-list">
            {visibleColleges.length === 0 ? (
              <div className="directory-empty">
                <p>No colleges match your current search or filters.</p>
                <button type="button" className="button-secondary" onClick={resetDirectoryFilters}>
                  Reset filters
                </button>
              </div>
            ) : (
              visibleColleges.map((college) => {
                const isSaved = savedIds.includes(college.id);
                const isCompared = comparedIds.includes(college.id);
                return (
                  <article className="directory-row" key={college.id}>
                    <img
                      src={college.image}
                      alt={`${college.name} campus`}
                      loading="lazy"
                      width={500}
                      height={333}
                      referrerPolicy="no-referrer"
                    />
                    <div className="directory-name">
                      <span className="directory-meta-line">
                        {college.location} · {college.discipline}
                      </span>
                      <h2>{college.name}</h2>
                      <small>{college.course}</small>
                    </div>
                    <div className="directory-fee">
                      <span>Est. annual tuition</span>
                      <strong>{college.fee}</strong>
                    </div>
                    <div className="directory-row-actions">
                      <button
                        type="button"
                        className={`row-icon-btn ${isCompared ? "active" : ""}`}
                        aria-label={
                          isCompared
                            ? `Remove ${college.name} from compare`
                            : `Add ${college.name} to compare`
                        }
                        aria-pressed={isCompared}
                        onClick={() => toggleCompare(college.id)}
                      >
                        <Scale size={16} />
                      </button>
                      <button
                        type="button"
                        className={`row-icon-btn ${isSaved ? "saved" : ""}`}
                        aria-label={isSaved ? `Unsave ${college.name}` : `Save ${college.name}`}
                        aria-pressed={isSaved}
                        onClick={() => toggleSaved(college.id)}
                      >
                        <Heart size={16} fill={isSaved ? "currentColor" : "none"} />
                      </button>
                      <button
                        type="button"
                        className="arrow-link"
                        onClick={() => openDetails(college.id, "directory")}
                        aria-label={`Explore ${college.name}`}
                      >
                        <ArrowUpRight size={19} />
                      </button>
                    </div>
                  </article>
                );
              })
            )}
          </section>

          <button type="button" className="directory-quiz" onClick={() => startQuiz(false)}>
            <span className="directory-quiz-copy">
              <Sparkles size={17} />
              <span>Prefer personalized recommendations based on your goals?</span>
            </span>
            <span className="directory-quiz-cta">
              Start your discovery <ArrowRight size={14} />
            </span>
          </button>

          <p className="sample-note">
            College profiles and fees shown are illustrative samples for discovery guidance.
          </p>
        </main>

        {renderCompareTray()}
        {compareModal}
      </div>
    );
  }

  const matchedDetail = matchedColleges.find((item) => item.id === selectedCollegeId);
  const college: CollegeProfile | undefined =
    matchedDetail ?? colleges.find((item) => item.id === selectedCollegeId) ?? colleges[0];
  if (!college) return null;
  const isSaved = savedIds.includes(college.id);
  const displayMatch = matchedDetail?.match ?? `${college.baseScore}%`;

  return (
    <div className="page-shell">
      {renderStickyHeader()}
      <main className="detail-shell">
        <div className="detail-breadcrumb">
          <button type="button" className="back-button" onClick={() => setScreen(returnScreen)}>
            <ArrowLeft size={16} />
            <span>{returnScreen === "results" ? "Back to matches" : "Back to colleges"}</span>
          </button>
          <span className="detail-breadcrumb-course">{college.discipline}</span>
        </div>

        <section className="detail-hero">
          <img src={college.image} alt={`Campus at ${college.name}`} referrerPolicy="no-referrer" />
          <div className="detail-overlay" />
          <div className="detail-hero-copy">
            <div className="detail-location">
              <MapPin size={14} /> {college.location}
            </div>
            <h1>{college.name}</h1>
            <p>{college.course}</p>
            <div className="detail-hero-actions">
              {college.website ? (
                <a
                  className="button-primary"
                  href={college.website}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Visit college website <ArrowUpRight size={15} />
                </a>
              ) : (
                <button
                  type="button"
                  className="button-primary"
                  onClick={() => setWebsiteModalCollege(college)}
                >
                  Visit college website <ArrowUpRight size={15} />
                </button>
              )}
              <button
                type="button"
                className={`detail-save ${isSaved ? "saved" : ""}`}
                onClick={() => toggleSaved(college.id)}
              >
                <Heart size={16} fill={isSaved ? "currentColor" : "none"} />
                <span>{isSaved ? "Saved to shortlist" : "Save college"}</span>
              </button>
            </div>
          </div>
        </section>

        {college.gallery.length > 0 && (
          <section className="detail-gallery" aria-labelledby="campus-gallery-heading">
            <div className="detail-gallery-head">
              <div>
                <p className="eyebrow">Campus gallery</p>
                <h2 id="campus-gallery-heading">Life around campus</h2>
              </div>
              <button
                type="button"
                className="gallery-quick-btn"
                onClick={() => setGalleryIndex(0)}
              >
                <Images size={15} />
                <span>Quick view ({college.gallery.length})</span>
              </button>
            </div>
            <div className="detail-gallery-grid">
              {college.gallery.map((photo, index) => (
                <button
                  type="button"
                  key={photo.label}
                  className="gallery-thumb-card"
                  onClick={() => setGalleryIndex(index)}
                  aria-label={`Open ${photo.label} photo for ${college.name}`}
                >
                  <div className="gallery-thumb-media">
                    <img
                      src={photo.src}
                      alt={`${photo.label} at ${college.name}`}
                      loading="lazy"
                      width={800}
                      height={600}
                      referrerPolicy="no-referrer"
                    />
                    <span className="gallery-thumb-zoom" aria-hidden="true">
                      <Maximize2 size={14} />
                    </span>
                  </div>
                  <div className="gallery-thumb-meta">
                    <strong>{photo.label}</strong>
                    <small>{photo.caption}</small>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        <section className="detail-body">
          <div className="detail-intro">
            <p className="eyebrow">A closer look</p>
            <h2>
              Find your next
              <br />
              <em>possibility.</em>
            </h2>
            <p className="detail-overview">{college.overview}</p>
            <button
              type="button"
              className="button-primary"
              onClick={() => talkToAdvisor(college.name)}
            >
              {enquired ? "We’ll be in touch" : "Speak with a counsellor"} <ArrowRight size={15} />
            </button>
          </div>
          <div className="detail-facts">
            <div>
              <span>Programme</span>
              <strong>{college.course}</strong>
              <small>{college.duration}</small>
            </div>
            <div>
              <span>Location &amp; accreditation</span>
              <strong>{college.location}</strong>
              <small>{college.accreditation}</small>
            </div>
            <div>
              <span>Estimated annual tuition</span>
              <strong>{college.fee}</strong>
              <small>Illustrative sample fee</small>
            </div>
            <div>
              <span>Fit &amp; highlights</span>
              <strong>{displayMatch} alignment</strong>
              <small>{college.highlights.join(" · ")}</small>
            </div>
          </div>
        </section>

        <p className="detail-disclaimer">
          Illustrative sample profile for guidance only. No official rankings or placement
          statistics are represented.
        </p>
      </main>

      <Dialog.Root
        open={galleryIndex !== null}
        onOpenChange={(open) => {
          if (!open) setGalleryIndex(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="adv-overlay" />
          <Dialog.Content
            className="adv-dialog gallery-dialog"
            onKeyDown={(event) => {
              if (galleryIndex === null) return;
              if (event.key === "ArrowRight") {
                event.preventDefault();
                setGalleryIndex((galleryIndex + 1) % college.gallery.length);
              } else if (event.key === "ArrowLeft") {
                event.preventDefault();
                setGalleryIndex(
                  (galleryIndex - 1 + college.gallery.length) % college.gallery.length,
                );
              }
            }}
          >
            <div className="adv-sheet-handle" aria-hidden="true" />
            <Dialog.Close className="adv-close" aria-label="Close campus gallery">
              <X size={18} />
            </Dialog.Close>
            {galleryIndex !== null && college.gallery[galleryIndex] && (
              <>
                <span className="adv-kicker">
                  Campus gallery · {galleryIndex + 1} of {college.gallery.length}
                </span>
                <Dialog.Title className="adv-title gallery-dialog-title">
                  {college.gallery[galleryIndex].label}
                </Dialog.Title>
                <Dialog.Description className="adv-desc">
                  {college.name} — {college.gallery[galleryIndex].caption}
                </Dialog.Description>
                <div
                  className="gallery-stage"
                  onTouchStart={(event) => {
                    touchStartXRef.current = event.touches[0]?.clientX ?? null;
                  }}
                  onTouchEnd={(event) => {
                    if (touchStartXRef.current === null || galleryIndex === null) return;
                    const deltaX =
                      (event.changedTouches[0]?.clientX ?? touchStartXRef.current) -
                      touchStartXRef.current;
                    touchStartXRef.current = null;
                    if (Math.abs(deltaX) < 36) return;
                    if (deltaX < 0) {
                      setGalleryIndex((galleryIndex + 1) % college.gallery.length);
                    } else {
                      setGalleryIndex(
                        (galleryIndex - 1 + college.gallery.length) % college.gallery.length,
                      );
                    }
                  }}
                >
                  <img
                    key={college.gallery[galleryIndex].src}
                    src={college.gallery[galleryIndex].src}
                    alt={`${college.gallery[galleryIndex].label} at ${college.name}`}
                    referrerPolicy="no-referrer"
                  />
                  <button
                    type="button"
                    className="gallery-nav-btn prev"
                    aria-label="Previous photo"
                    onClick={() =>
                      setGalleryIndex(
                        (galleryIndex - 1 + college.gallery.length) % college.gallery.length,
                      )
                    }
                  >
                    <ChevronLeft size={20} />
                  </button>
                  <button
                    type="button"
                    className="gallery-nav-btn next"
                    aria-label="Next photo"
                    onClick={() => setGalleryIndex((galleryIndex + 1) % college.gallery.length)}
                  >
                    <ChevronRight size={20} />
                  </button>
                </div>
                <div className="gallery-strip" role="tablist" aria-label="Choose campus photo">
                  {college.gallery.map((photo, index) => (
                    <button
                      type="button"
                      key={photo.label}
                      role="tab"
                      aria-selected={index === galleryIndex}
                      className={`gallery-strip-btn ${index === galleryIndex ? "active" : ""}`}
                      onClick={() => setGalleryIndex(index)}
                    >
                      <img src={photo.src} alt={photo.label} referrerPolicy="no-referrer" />
                      <span>{photo.label}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <Dialog.Root
        open={Boolean(websiteModalCollege)}
        onOpenChange={(open) => {
          if (!open) setWebsiteModalCollege(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="adv-overlay" />
          <Dialog.Content className="adv-dialog website-dialog">
            <div className="adv-sheet-handle" aria-hidden="true" />
            <Dialog.Close className="adv-close" aria-label="Close portal details">
              <X size={18} />
            </Dialog.Close>
            {websiteModalCollege && (
              <>
                <span className="adv-kicker">Official college portal</span>
                <Dialog.Title className="adv-title">{websiteModalCollege.name}</Dialog.Title>
                <Dialog.Description className="adv-desc">
                  This listing is an illustrative sample profile for discovery guidance. Search the
                  web for official admissions updates or ask an advisor to share verified college
                  links and brochures.
                </Dialog.Description>
                <div className="website-dialog-meta">
                  <div>
                    <span>Programme</span>
                    <strong>{websiteModalCollege.course}</strong>
                  </div>
                  <div>
                    <span>Location</span>
                    <strong>{websiteModalCollege.location}</strong>
                  </div>
                </div>
                <div className="website-dialog-actions">
                  <a
                    className="button-primary"
                    href={`https://www.google.com/search?q=${encodeURIComponent(
                      `${websiteModalCollege.name} ${websiteModalCollege.city} official website`,
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setWebsiteModalCollege(null)}
                  >
                    Search official website <ArrowUpRight size={15} />
                  </a>
                  <button
                    type="button"
                    className="button-secondary"
                    onClick={() => {
                      const targetName = websiteModalCollege.name;
                      setWebsiteModalCollege(null);
                      talkToAdvisor(targetName);
                    }}
                  >
                    Request verified brochure <ArrowRight size={15} />
                  </button>
                </div>
              </>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
