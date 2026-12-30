export type DefaultEngineeringCategory = 
  | "Feature ✨" 
  | "Fix 🐛" 
  | "Refactor 🧹" 
  | "Architecture 🏗️" 
  | "Infra/DevOps 🚀" 
  | "Spike/R&D 🔬";

export type DefaultMarketingCategory =
  | "Campaña / Growth 📈"
  | "Conversión & Funnel 🎯"
  | "Contenido & SEO ✍️"
  | "Branding & Eventos 🎨"
  | "Lanzamiento 🚀";

export type DefaultBusinessCategory =
  | "Diseño & UX 🖌️"
  | "Estrategia & Liderazgo 👥"
  | "Ventas & Revenue 💰"
  | "Operaciones & Proceso ⚙️"
  | "Alianzas & Partners 🤝";

export type LogCategory = 
  | DefaultEngineeringCategory 
  | DefaultMarketingCategory 
  | DefaultBusinessCategory 
  | (string & {});

export interface WorkExperience {
  id: string;
  userId?: string;
  company: string; // e.g. "Acme Cloud Labs / Apex Global"
  role: string; // e.g. "Senior Full Stack Developer"
  startDate: string; // e.g. "Oct 2025" or "2022"
  endDate?: string; // e.g. "Present" or "2024"
  isCurrent?: boolean; // true if currently working here
  location?: string; // e.g. "San Francisco, CA / Remote"
  summary?: string; // brief context/mission of the team or role
  bullets?: string[]; // real textual bullets extracted from CV
  technologies?: string[]; // primary tech stack
  isPersonalProjects?: boolean; // true if this is the personal projects container
  updatesCount?: number; // Number of content revisions after initial creation (vN - 1)
  deletedAt?: number; // Epoch ms timestamp when moved to history trash
  createdAt: number;
  updatedAt: number;
}

export interface LogEntry {
  id: string;
  userId?: string; // Links log to a specific user profile
  /**
   * Strictly links this achievement to its parent WorkExperience.
   * Optional in the TS type only for legacy migration compatibility (historical logs
   * imported before parent-child enforcement); normalized to a valid parent ID (e.g.
   * "exp-personal") in Firestore persistence (buildLogFields / docToLogEntry).
   */
  experienceId?: string;
  originalBullet?: string; // Reference to the original CV bullet this achievement was extracted from
  date: string; // ISO format: YYYY-MM-DD
  client: string; // e.g. "Acme Corp", "ClientX"
  project: string; // e.g. "Digital Submissions", "Checkout Revamp"
  category: LogCategory;
  // 1. Logro (multilínea): campo resumen; cuando includeInCv !== false actúa como viñeta directa de su Experiencia y CV
  title: string;
  logro?: string; // Alias opcional para title
  includeInCv?: boolean; // Si es !== false, su title se proyecta como viñeta en la Experiencia padre y CV; si es false, queda solo en Bitácora
  
  // Acordeones estructurados independientes con signo +:
  whatWasSought?: string; // 2. ¿Qué se buscaba lograr?
  whyImportant?: string;  // 3. ¿Por qué era importante?
  howApplied?: string;    // 4. ¿Cómo se aplicó la solución?
  impact: string;         // 5. El impacto (resultado medible / fórmula XYZ)
  description?: string;   // 7. Detalle o Descripción: espacio amplio para explayarse en todo lo que se hizo
  
  tags: string[];
  isPublic: boolean; // Default false (Bóveda Privada / Confidencial). If true, appears in Public Deck & First Mate
  sortOrder?: number; // Índice manual no negativo para ordenar logros dentro de su Experiencia y Bitácora
  updatesCount?: number; // Número de modificaciones de contenido registradas tras su creación (vN - 1)
  deletedAt?: number; // Epoch ms timestamp when moved to history trash
  createdAt: number;
  updatedAt: number;
}

export type RevisionEntityType = "log" | "experience";

export type RevisionSource =
  | "initial"
  | "manual_form"
  | "json_editor"
  | "json_import"
  | "restore";

export interface LogRevisionSnapshot {
  date: string;
  client: string;
  project: string;
  category: string;
  title: string;
  whatWasSought: string;
  whyImportant: string;
  howApplied: string;
  impact: string;
  description: string;
  tags: string[];
  experienceId: string;
}

export interface ExperienceRevisionSnapshot {
  company: string;
  role: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  location: string;
  summary: string;
  bullets: string[];
  technologies: string[];
  isPersonalProjects: boolean;
}

export interface EntityRevision<
  TSnapshot = LogRevisionSnapshot | ExperienceRevisionSnapshot,
> {
  id: string;
  userId: string;
  parentId: string;
  entityType: RevisionEntityType;
  versionNumber: number;
  source: RevisionSource;
  changedFields: string[];
  snapshot: TSnapshot;
  createdAt: number;
}

export type LogRevision = EntityRevision<LogRevisionSnapshot>;
export type ExperienceRevision = EntityRevision<ExperienceRevisionSnapshot>;

export interface AiUsageRecord {
  monthKey: string; // e.g. "2026-10"
  count: number; // 0 to 3 for Free tier
  lastUsed: number; // timestamp ms for 2-minute cooldown
}

export interface EmploymentSocialLinks {
  linkedin?: string;
  github?: string;
  portfolio?: string;
  behance?: string; // Behance / Dribbble para Diseñadores y Creativos
  dribbble?: string;
  leetcode?: string;
  wellfound?: string; // AngelList
  stackoverflow?: string;
  techBlog?: string; // Dev.to, Substack, Medium
  twitter?: string; // X / Tech Twitter
  [key: string]: string | undefined;
}

export type SkillCategory = 
  | "Languages" 
  | "Frameworks" 
  | "Cloud/DevOps" 
  | "Architecture"
  | "Herramientas & Canales"
  | "Especialidad & Estrategia"
  | "Diseño & Creatividad"
  | "Metodologías"
  | (string & {});

export type SubscriptionStatus =
  | "active"
  | "trialing"
  | "past_due"
  | "canceled"
  | "incomplete"
  | "incomplete_expired"
  | "unpaid"
  | "paused";

export interface BillingState {
  tier: string;
  effectivePlan: string;
  subscriptionStatus: SubscriptionStatus | null;
  cancelAtPeriodEnd: boolean;
  currentPeriodEnd: string | null;
  hasActiveCustomer: boolean;
  isPastDue: boolean;
}

export interface BillingActions {
  startCheckout: (
    priceId: string,
    tier?: string,
    billingCycle?: "monthly" | "yearly"
  ) => Promise<void>;
  openBillingPortal: (targetPriceId?: string) => Promise<void>;
  refreshBillingState: () => Promise<void>;
}

export interface UserProfile {
  id: string;
  username?: string; // Custom public handle (e.g. "rjara001" for goalrecall/u/rjara001)
  name: string;
  email: string;
  avatar: string;
  title: string;
  bio: string;
  location: string;
  github?: string;
  linkedin?: string;
  socialLinks?: EmploymentSocialLinks;
  availabilityStatus?: string;
  skills: { name: string; category: SkillCategory }[];
  authProvider?: "google" | "password" | "github" | "linkedin" | "custom";
  plan?: "free" | "pro" | "power"; // Default "free"
  planOverride?: string | null;
  stripeCustomerId?: string | null;
  stripeSubscriptionId?: string | null;
  stripePriceId?: string | null;
  subscriptionStatus?: SubscriptionStatus | null;
  cancelAtPeriodEnd?: boolean;
  currentPeriodEnd?: number | null;
  paymentFailedAt?: number | null;
  aiUsage?: AiUsageRecord;
  isDemoUser?: boolean;
  isCustom?: boolean;
  createdAt?: number;
}

export interface CustomAccount {
  id: string;
  username?: string; // Custom public handle (e.g. "rjara001")
  name: string;
  email: string; // Used as login credential (case-insensitive)
  passwordHash: string; // Base64 encoded password hash
  title: string;
  avatar: string;
  bio?: string;
  location?: string;
  github?: string;
  linkedin?: string;
  socialLinks?: EmploymentSocialLinks;
  availabilityStatus?: string;
  skills?: { name: string; category: SkillCategory }[];
  createdAt: number;
}

export type InboxItemKind = "visitor_message" | "git_pr" | "gitlab_mr" | "jira_issue";

export interface InboxAchievementDraft {
  title: string;
  client: string;
  project: string;
  category: LogCategory;
  impact: string;
  whatWasSought?: string;
  whyImportant?: string;
  howApplied?: string;
  description?: string;
  tags: string[];
  starDraft?: {
    situation: string;
    task: string;
    action: string;
    result: string;
  };
}

export interface VisitorMessage {
  id: string;
  name: string;
  email: string;
  organization?: string;
  message: string;
  date: string;
  read: boolean;
  replied: boolean;
  sourceType?: InboxItemKind;
  sourceRef?: string;
  sourceUrl?: string;
  repositoryOrProject?: string;
  achievementDraft?: InboxAchievementDraft;
  convertedLogId?: string;
}

export interface FilterState {
  search: string;
  client: string;
  project: string;
  category: string;
  tag: string;
  dateRange: "all" | "7d" | "30d" | "90d" | "year";
  visibility: "all" | "public_only" | "private_only";
}

export interface PresetTemplate {
  name: string;
  category: LogCategory;
  title: string;
  description: string;
  impact: string;
  whatWasSought?: string;
  whyImportant?: string;
  howApplied?: string;
  tags: string[];
}

export interface XYZBullet {
  id: string;
  logId: string;
  client: string;
  project: string;
  date: string;
  bullet: string; // "Accomplished [X] as measured by [Y] by doing [Z]"
  originalTitle: string;
  impact: string;
}

export interface STARStory {
  id: string;
  title: string;
  category: LogCategory;
  client: string;
  project: string;
  situation: string; // Context & problem
  task: string;      // Objective & constraints
  action: string;    // Technical implementation
  result: string;    // Measurable outcome & impact
  tags: string[];
}

export interface CvContact {
  name: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  github: string;
  portfolio: string;
}

export interface CvExperience {
  id: string;
  company: string;
  role: string;
  location?: string;
  startDate?: string;
  endDate?: string;
  isCurrent?: boolean;
  description?: string;
  bullets: string[];
  technologies: string[];
  category: LogCategory;
}

export interface CvEducation {
  id: string;
  degree: string;
  institution: string;
  year?: string;
  status?: string;
}

export interface CvCertification {
  id: string;
  name: string;
  issuer: string;
  year?: string;
  credentialId?: string;
}

export interface CvProject {
  id: string;
  name: string;
  role?: string;
  description: string;
  technologies: string[];
  url?: string;
}

export interface CvLanguage {
  id: string;
  language: string;
  level: string;
}

export interface ExtractedCvData {
  contact: CvContact;
  summary: string;
  skills: {
    technical: string[];
    frameworks: string[];
    toolsCloud: string[];
    softSkills: string[];
  };
  experiences: CvExperience[];
  education: CvEducation[];
  certifications: CvCertification[];
  projects: CvProject[];
  languages: CvLanguage[];
  rawTextPreview?: string;
}

export interface CvPendingField {
  id: string;
  section: "contact" | "summary" | "skills" | "experiences" | "education" | "certifications" | "projects" | "languages";
  fieldName: string;
  label: string;
  description: string;
  severity: "high" | "medium" | "low";
  suggestedPrompt: string;
}

export * from "./offer";

export interface Product {
  id: string;
  userId: string;
  title: string;                 // Ej: "Myfeedin"
  tagline: string;               // Ej: "Widget Multi-Tenant de Feedback"
  description: string;           // Explicación técnica/funcional breve
  imageUrl: string;              // Screenshot del producto / preview
  liveUrl?: string;              // URL de producción (ej: https://myfeedin.com)
  repoUrl?: string;              // Repositorio (ej: GitHub)
  techStack: string[];           // Array de tecnologías ['React', 'Firebase', 'Resend']
  isPublic: boolean;             // Visibilidad en la Vitrina Pública
  createdAt: string;             // ISO date string
  updatedAt?: string;            // ISO date string
  badge?: string;                // Ej: "SaaS / Propio", "Open Source", "MVP"
  relatedAchievementIds?: string[]; // IDs de Logros XYZ asociados
}

export interface TechnicalCertification {
  id: string;
  userId?: string;
  name: string;
  issuer: string;
  issueDate: string;
  expirationDate?: string;
  credentialId?: string;
  credentialUrl?: string;
  skills: string[];
  badgeImage?: string;
  summary?: string;
  isPublic: boolean;
  createdAt: number;
  updatedAt: number;
}

export type CareerGoalCategory =
  | "certification"
  | "study"
  | "academic"
  | "target_company"
  | "role_elevation"
  | "open_source";

export type CareerGoalStatus = "backlog" | "in_progress" | "achieved";

export interface CareerGoalActionItem {
  id: string;
  text: string;
  done: boolean;
}

export interface CareerGoal {
  id: string;
  userId?: string;
  title: string;
  category: CareerGoalCategory;
  targetDate?: string;
  status: CareerGoalStatus;
  whyImportant?: string;
  actionItems?: CareerGoalActionItem[];
  notes?: string;
  achievedDate?: string;
  linkedCertificationId?: string;
  createdAt: number;
  updatedAt: number;
}

export * from "./cv";
export * from "./qaBank";
export * from "./audit";

/** Section an edit modal should auto-expand, scroll to and focus when opened. */
export type EditFocusTarget = "dates";

export interface EditModalOptions {
  focus?: EditFocusTarget;
}

export interface MyfeedinTicket {
  id: string;
  projectId: string;
  agentId: string | null;
  agentName: string | null;
  type: string;
  title: string;
  description: string;
  userEmail: string;
  status: string;
  originUrl: string;
  createdAt: string;
  updatedAt: string;
}

export interface MyfeedinSyncPayload {
  slug: string;
  displayName: string;
  role?: string;
  bio?: string;
  location?: string;
  availabilityStatus?: string;
  skills?: { name: string; category?: string }[];
  socialLinks?: Record<string, string | undefined>;
  logs?: Array<{
    date: string;
    client: string;
    project: string;
    category: string;
    title: string;
    impact: string;
    tags: string[];
    howApplied?: string;
  }>;
  products?: Array<{
    title: string;
    tagline: string;
    description: string;
    liveUrl?: string;
    repoUrl?: string;
    techStack: string[];
    badge?: string;
  }>;
  certifications?: Array<{
    name: string;
    issuer: string;
    issueDate: string;
    skills: string[];
  }>;
}

export interface MyfeedinTicketsResponse {
  tickets: MyfeedinTicket[];
  total: number;
  agentId: string;
}

export * from "./offerFlow";





