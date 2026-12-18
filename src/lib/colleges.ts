import campusAsset from "@/assets/college-campus.webp.asset.json";
import campusBusinessImg from "@/assets/images/campus_business_pune_1797438692207.jpg";
import campusDesignImg from "@/assets/images/campus_design_mumbai_1797438694022.jpg";
import campusLawImg from "@/assets/images/campus_law_delhi_1797438694200.jpg";
import campusMedicalImg from "@/assets/images/campus_medical_chennai_1797438694998.jpg";
import campusTechImg from "@/assets/images/campus_tech_bengaluru_1797438692432.jpg";
import galleryCampusBuildingImg from "@/assets/images/gallery_campus_building_1797509439949.jpg";
import galleryCollegeLibraryImg from "@/assets/images/gallery_college_library_1797509439675.jpg";
import galleryComputerLabImg from "@/assets/images/gallery_computer_lab_1797509439022.jpg";
import galleryCulturalEventImg from "@/assets/images/gallery_cultural_event_1797509439247.jpg";
import { DEFAULT_SCORING_CONFIG, type ScoringConfig } from "@/lib/admin-schema";

export type QuizQuestion = {
  id?: string;
  stepOrder?: number;
  title: string;
  description: string;
  aside: string;
  options: string[];
  images: string[];
  multi?: boolean;
};

export type GalleryPhoto = {
  src: string;
  label: string;
  caption: string;
};

export type CollegeProfile = {
  id: string;
  name: string;
  city: string;
  location: string;
  discipline: string;
  course: string;
  fee: string;
  annualFeeLakhs: number;
  duration: string;
  accreditation: string;
  highlights: string[];
  overview: string;
  defaultTag: string;
  baseScore: number;
  image: string;
  website: string;
  gallery: GalleryPhoto[];
  isPublished?: boolean;
};

export type ScoreBreakdown = {
  baseScore: number;
  disciplinePts: number;
  cityPts: number;
  budgetPts: number;
  priorityPts: number;
  subjectPts: number;
  rawScore: number;
  cappedScore: number;
};

export type MatchedCollege = CollegeProfile & {
  match: string;
  matchScore: number;
  tag: string;
  scoreBreakdown: ScoreBreakdown;
};

export const questions: QuizQuestion[] = [
  {
    title: "What would you like to study?",
    description: "Choose the education path that interests you.",
    aside: "Discover your interests. Build your future.",
    options: [
      "Engineering & Technology",
      "Business & Management",
      "Medicine & Healthcare",
      "Design & Creative Arts",
      "Law & Public Policy",
      "Arts & Humanities",
    ],
    images: [campusTechImg, campusDesignImg],
  },
  {
    title: "Where would you prefer to study?",
    description: "Choose your preferred study destination.",
    aside: "The right opportunity, in the right location.",
    options: ["Bengaluru", "Mumbai", "Delhi NCR", "Pune", "Chennai", "Open to anywhere"],
    images: [campusBusinessImg, campusLawImg],
  },
  {
    title: "What is your approximate annual college budget?",
    description: "Choose a budget that suits your financial plans.",
    aside: "Quality education within your budget.",
    options: [
      "Under ₹2 lakh",
      "₹2–5 lakh",
      "₹5–10 lakh",
      "₹10–20 lakh",
      "₹20 lakh+",
      "I’m still exploring",
    ],
    images: [campusAsset.url, campusMedicalImg],
  },
  {
    title: "What is your current academic qualification?",
    description: "Help us understand your education background.",
    aside: "Every academic journey has a starting point.",
    options: [
      "Class 12 / Higher Secondary",
      "Currently in Class 12",
      "Undergraduate degree",
      "Diploma",
      "Postgraduate degree",
      "Other qualification",
    ],
    images: [campusLawImg, campusTechImg],
  },
  {
    title: "What matters most when choosing your college?",
    description: "Select the factors that matter most to you.",
    aside: "Choose what matters most for your future.",
    options: [
      "Academic reputation",
      "Affordable fees",
      "Career opportunities",
      "Campus life",
      "Location & commute",
      "Scholarships & aid",
    ],
    images: [campusDesignImg, campusBusinessImg],
    multi: true,
  },
];

export const sampleCampusGallery: GalleryPhoto[] = [
  {
    src: galleryCampusBuildingImg,
    label: "Campus building",
    caption: "Main academic courtyard and sunlit walkways",
  },
  {
    src: galleryComputerLabImg,
    label: "Computer lab",
    caption: "Daylit workstations and hands-on learning spaces",
  },
  {
    src: galleryCollegeLibraryImg,
    label: "College library",
    caption: "Quiet reading halls, study tables, and reference stacks",
  },
  {
    src: galleryCulturalEventImg,
    label: "Cultural event",
    caption: "Student performances and campus festival gatherings",
  },
];

export const presetCollegeImages = [
  { label: "Bengaluru Tech Campus", src: campusTechImg },
  { label: "Pune Business Campus", src: campusBusinessImg },
  { label: "Mumbai Design Studio", src: campusDesignImg },
  { label: "Chennai Health Sciences", src: campusMedicalImg },
  { label: "Delhi Law Campus", src: campusLawImg },
  { label: "Liberal Arts Courtyard", src: campusAsset.url },
  ...sampleCampusGallery.map((item) => ({ label: item.label, src: item.src })),
];

export const colleges: CollegeProfile[] = [
  {
    id: "atria-bengaluru",
    name: "Atria Institute of Technology",
    city: "Bengaluru",
    location: "Bengaluru, Karnataka",
    discipline: "Engineering & Technology",
    course: "B.E. Computer Science & Engineering",
    fee: "₹2.4L / year",
    annualFeeLakhs: 2.4,
    duration: "4 years · Full-time",
    accreditation: "NAAC Accredited · Autonomous",
    highlights: ["Career opportunities", "Location & commute", "Affordable fees"],
    overview:
      "A technology-focused campus in North Bengaluru offering project-led undergraduate engineering tracks with industry lab partnerships.",
    defaultTag: "Strong course fit",
    baseScore: 76,
    image: campusTechImg,
    website: "https://www.atria.edu",
    gallery: sampleCampusGallery,
  },
  {
    id: "pinnacle-pune",
    name: "Pinnacle School of Business",
    city: "Pune",
    location: "Pune, Maharashtra",
    discipline: "Business & Management",
    course: "BBA — Business Analytics & Finance",
    fee: "₹3.8L / year",
    annualFeeLakhs: 3.8,
    duration: "3 years · Full-time",
    accreditation: "UGC Recognised · Case-Method Curriculum",
    highlights: ["Career opportunities", "Academic reputation", "Campus life"],
    overview:
      "An undergraduate management school in Pune combining quantitative analytics, corporate internships, and residential campus mentorship.",
    defaultTag: "Career focused",
    baseScore: 75,
    image: campusBusinessImg,
    website: "",
    gallery: sampleCampusGallery,
  },
  {
    id: "meridian-mumbai",
    name: "Meridian University of Design & Tech",
    city: "Mumbai",
    location: "Mumbai, Maharashtra",
    discipline: "Design & Creative Arts",
    course: "B.Des — Communication & Product Design",
    fee: "₹4.6L / year",
    annualFeeLakhs: 4.6,
    duration: "4 years · Studio-based",
    accreditation: "Studio Accredited · Portfolio Intake",
    highlights: ["Campus life", "Career opportunities", "Scholarships & aid"],
    overview:
      "A contemporary studio university in Mumbai blending interaction design, prototyping workshops, and critique-led mentorship.",
    defaultTag: "Studio mentorship",
    baseScore: 74,
    image: campusDesignImg,
    website: "",
    gallery: sampleCampusGallery,
  },
  {
    id: "kaveri-chennai",
    name: "Kaveri Institute of Health Sciences",
    city: "Chennai",
    location: "Chennai, Tamil Nadu",
    discipline: "Medicine & Healthcare",
    course: "B.Sc. Allied Health & Clinical Research",
    fee: "₹3.2L / year",
    annualFeeLakhs: 3.2,
    duration: "4 years · Clinical Rotations",
    accreditation: "Teaching Hospital Affiliated",
    highlights: ["Academic reputation", "Career opportunities", "Scholarships & aid"],
    overview:
      "A clinical sciences campus in Chennai paired with a multi-specialty teaching hospital for early hands-on patient care training.",
    defaultTag: "Clinical training",
    baseScore: 74,
    image: campusMedicalImg,
    website: "",
    gallery: sampleCampusGallery,
  },
  {
    id: "indraprastha-delhi",
    name: "Indraprastha School of Law & Policy",
    city: "Delhi NCR",
    location: "Delhi NCR",
    discipline: "Law & Public Policy",
    course: "B.A. LL.B. (Hons.) Integrated",
    fee: "₹2.9L / year",
    annualFeeLakhs: 2.9,
    duration: "5 years · Integrated",
    accreditation: "BCI Approved · Moot Court Society",
    highlights: ["Academic reputation", "Affordable fees", "Career opportunities"],
    overview:
      "An integrated law and public policy institution in Delhi NCR known for constitutional moot courts, legal aid clinics, and judicial prep.",
    defaultTag: "Academic depth",
    baseScore: 75,
    image: campusLawImg,
    website: "",
    gallery: sampleCampusGallery,
  },
  {
    id: "nalanda-bengaluru",
    name: "Nalanda College of Liberal Arts",
    city: "Bengaluru",
    location: "Bengaluru, Karnataka",
    discipline: "Arts & Humanities",
    course: "B.A. (Hons.) Economics & Psychology",
    fee: "₹1.8L / year",
    annualFeeLakhs: 1.8,
    duration: "3 years · Honours",
    accreditation: "NAAC A+ · Research Seminars",
    highlights: ["Affordable fees", "Campus life", "Scholarships & aid"],
    overview:
      "An interdisciplinary humanities and social sciences college offering small seminar cohorts, research fellowships, and merit scholarships.",
    defaultTag: "Within budget",
    baseScore: 73,
    image: campusAsset.url,
    website: "",
    gallery: sampleCampusGallery,
  },
];

function matchesBudget(annualFeeLakhs: number, budgetChoice: string | undefined): boolean {
  if (!budgetChoice || budgetChoice === "I’m still exploring") return true;
  if (budgetChoice === "Under ₹2 lakh") return annualFeeLakhs <= 2.1;
  if (budgetChoice === "₹2–5 lakh") return annualFeeLakhs >= 1.8 && annualFeeLakhs <= 5.2;
  if (budgetChoice === "₹5–10 lakh") return annualFeeLakhs <= 10;
  return true;
}

export function scoreAllColleges(
  answers: Record<number, string | string[]>,
  preferredSubject: string,
  catalogColleges: CollegeProfile[] = colleges,
  scoring: ScoringConfig = DEFAULT_SCORING_CONFIG,
): MatchedCollege[] {
  const studyField = typeof answers[0] === "string" ? answers[0] : undefined;
  const city = typeof answers[1] === "string" ? answers[1] : undefined;
  const budget = typeof answers[2] === "string" ? answers[2] : undefined;
  const priorities = Array.isArray(answers[4]) ? answers[4] : [];
  const subjectNeedle = preferredSubject.trim().toLowerCase();

  const scored = catalogColleges.map((college) => {
    const baseScore = college.baseScore;
    let disciplinePts = 0;
    let cityPts = 0;
    let budgetPts = 0;
    let priorityPts = 0;
    let subjectPts = 0;
    let reason = college.defaultTag;

    if (studyField && college.discipline === studyField) {
      disciplinePts = scoring.disciplineMatchPts;
      reason = "Strong course fit";
    }

    if (city && city !== "Open to anywhere" && college.city === city) {
      cityPts = scoring.cityMatchPts;
      if (studyField && college.discipline === studyField) {
        reason = "Course & city match";
      } else {
        reason = `Located in ${city}`;
      }
    }

    if (
      budget &&
      budget !== "I’m still exploring" &&
      matchesBudget(college.annualFeeLakhs, budget)
    ) {
      budgetPts = scoring.budgetMatchPts;
      if (reason === college.defaultTag) reason = "Within your budget";
    }

    const matchedPriorities = priorities.filter((priority) =>
      college.highlights.includes(priority),
    );
    priorityPts = Math.min(
      matchedPriorities.length * scoring.priorityEachPts,
      scoring.priorityMaxPts,
    );
    if (matchedPriorities.length > 0 && reason === college.defaultTag) {
      reason = matchedPriorities[0] ?? college.defaultTag;
    }

    if (
      subjectNeedle &&
      `${college.course} ${college.discipline} ${college.overview}`
        .toLowerCase()
        .includes(subjectNeedle)
    ) {
      subjectPts = scoring.subjectMatchPts;
      reason = "Matches your subject";
    }

    const rawScore = baseScore + disciplinePts + cityPts + budgetPts + priorityPts + subjectPts;
    const cappedScore = Math.min(scoring.maxScore, Math.max(scoring.minScore, rawScore));

    return {
      ...college,
      matchScore: cappedScore,
      match: `${cappedScore}%`,
      tag: reason,
      scoreBreakdown: {
        baseScore,
        disciplinePts,
        cityPts,
        budgetPts,
        priorityPts,
        subjectPts,
        rawScore,
        cappedScore,
      },
    };
  });

  return scored.sort((a, b) => b.matchScore - a.matchScore);
}

export function getPersonalizedMatches(
  answers: Record<number, string | string[]>,
  preferredSubject: string,
  catalogColleges: CollegeProfile[] = colleges,
  scoring: ScoringConfig = DEFAULT_SCORING_CONFIG,
): MatchedCollege[] {
  return scoreAllColleges(answers, preferredSubject, catalogColleges, scoring).slice(0, 3);
}
