import { DocsViewLocale } from "./types";

export const DOCS_EN: DocsViewLocale = {
  badge: "Documentation & Guide",
  heroGuideDirect: "Complete GoalRecall Guide · Direct link: /docs",
  heroTitlePrefix: "Master ",
  heroTitleHighlight: "GoalRecall",
  heroTitleSuffix: " from start to finish.",
  heroDescription:
    "Step-by-step guide to capturing achievements in 40 seconds, evaluating job offers honestly without fabricated skills, reusing interview answers in the Q&A Bank, and exporting focused resumes.",
  navTitle: "Workflow Chapters",
  searchPlaceholder: "Search modules, questions, or keywords (e.g. PDF, Free, Q&A, gap)...",
  searchEmptyTitle: "No matching guide entries",
  searchEmptyDesc: "Try another term such as achievements, offers, resume, trash, backup, or privacy.",
  clearSearchBtn: "Clear search",
  searchResultsLabel: (count: number) => `${count} result${count === 1 ? "" : "s"} found`,
  searchChapterTag: "Chapter",
  searchFaqTag: "FAQ",
  demoDeckBtn: "Open Public Showcase",
  shortcutBtn: "Log Achievement (⌘K)",
  accessAccount: "Sign In",
  signInForToolLabel: "Sign in to open this module",
  download: {
    buttonLabel: "Download guide",
    menuHeading: "Generated dynamically from live docs",
    markdownLabel: "Markdown (.md)",
    markdownDesc: "Structured plain text with every chapter & FAQ",
    pdfLabel: "PDF (.pdf)",
    pdfDesc: "Formatted document ready to read or print",
    downloadedNotice: (format) => `Full guide downloaded as ${format}.`,
    tocHeading: "Workflow Table of Contents",
    generatedLabel: "Auto-generated from /docs",
  },
  stageLabels: {
    start: "1. Get Started",
    grow: "2. Grow & Evidence",
    apply: "3. Apply & Interview",
    share: "4. Share & Control",
  },
  chapters: [
    {
      id: "overview",
      stage: "start",
      number: "01",
      title: "Overview & Quick Map",
      subtitle: "Your career single source of truth without scattered documents.",
      summary:
        "GoalRecall stores your roles, projects, certifications, and verified achievements once so you can reuse them across performance reviews, your public showcase, and tailored applications.",
      whatItSolvesTitle: "What problem it solves",
      whatItSolves:
        "Stops career amnesia months after shipping work and replaces out-of-sync Word resumes. Confidential details stay in your Private Vault; only items you explicitly publish appear in your Public Showcase.",
      howToTitle: "End-to-end flow in 4 steps",
      steps: [
        {
          title: "1. Build your base",
          desc: "Import an existing resume (PDF, DOCX, or text) or add companies and personal projects manually.",
        },
        {
          title: "2. Capture achievements live",
          desc: "Use New Achievement or press Ctrl+K / ⌘K to record impact and metrics in under a minute.",
        },
        {
          title: "3. Apply honestly",
          desc: "Evaluate job descriptions in Offers & Match, export a focused PDF/Word resume, and save answers in the Global Q&A Bank.",
        },
        {
          title: "4. Share & back up",
          desc: "Share approved public items on /u/username and download full open JSON backups anytime.",
        },
      ],
      keyRulesTitle: "Core principles",
      keyRules: [
        "Every new record starts private by default; nothing is shared publicly without your toggle.",
        "GoalRecall never invents skills, percentages, or resume bullets you do not have.",
        "You can export your complete dataset as open JSON at any moment.",
      ],
      keywords: ["overview", "start", "vault", "ssot", "workflow", "map", "how it works"],
      ctaLabel: "Open My Logbook",
      ctaAction: "timeline",
    },
    {
      id: "base-profile",
      stage: "start",
      number: "02",
      title: "Base Resume, Experiences & Achievements",
      subtitle: "Import your background and capture real impact in 40 seconds.",
      summary:
        "Your logbook groups achievements under each company or personal project container. Start either by importing a resume or logging achievements directly.",
      whatItSolvesTitle: "How companies, bullets, and logs connect",
      whatItSolves:
        "Each experience stores role, dates, stack, and original resume bullets. Any achievement with Include in Resume enabled automatically feeds your exported resumes.",
      howToTitle: "Two ways to build your foundation",
      steps: [
        {
          title: "Import Resume (PDF, DOCX, or plain text)",
          desc: "Upload your resume to extract roles, dates, skills, and bullets, then review pending fields before saving.",
        },
        {
          title: "40-Second Quick Log (⌘K / Ctrl+K)",
          desc: "Only title and main impact are required upfront. Expand optional (+) sections when you want deeper context or technical notes.",
        },
        {
          title: "Batch paste or extract bullets",
          desc: "Paste multiple bullets at once or promote individual experience bullets into structured achievements in one click.",
        },
        {
          title: "Order & filter",
          desc: "Reorder achievements inside each role and filter by company, category, tag, or date range.",
        },
      ],
      keyRulesTitle: "Best practices",
      keyRules: [
        "Keep 'Include in Resume' on high-signal bullets and turn it off for internal tracking notes.",
        "Use the Personal Projects container for side projects, open-source work, or R&D.",
        "Toggle Public Showcase independently per achievement.",
      ],
      keywords: ["import", "resume", "cv", "pdf", "docx", "experience", "achievement", "40 seconds", "bullets", "ctrl+k"],
      ctaLabel: "Import Resume",
      ctaAction: "cv_upload",
    },
    {
      id: "ai-assistant",
      stage: "grow",
      number: "03",
      title: "AI Assistant: Google XYZ & STAR",
      subtitle: "Turn rough technical notes into measurable bullets and interview stories.",
      summary:
        "Built on top of your real records, the assistant helps frame resume bullets using Google XYZ and behavioral interview answers using STAR.",
      whatItSolvesTitle: "When to use each structure",
      whatItSolves:
        "Listing duties ('built an API') hides impact. Google XYZ highlights measurable outcomes on resumes, while STAR organizes Situation, Task, Action, and Result for interviews.",
      howToTitle: "How to use it truthfully",
      steps: [
        {
          title: "Start from real facts",
          desc: "Write what changed, how it was measured (latency, revenue, reliability), and what technical work delivered it.",
        },
        {
          title: "Format with Google XYZ",
          desc: "Combine Accomplished [X], as measured by [Y], by doing [Z] into one crisp bullet.",
        },
        {
          title: "Review STAR before interviews",
          desc: "Walk through Situation, Task, Action, and Result to keep technical stories grounded and concise.",
        },
      ],
      keyRulesTitle: "Truthfulness guardrails",
      keyRules: [
        "If an exact percentage is unknown, use verified qualitative impact instead of guessing numbers.",
        "AI-assisted calls follow the monthly usage quota for Free accounts.",
      ],
      keywords: ["ai", "google xyz", "star", "interview", "metrics", "quota", "bullets"],
      ctaLabel: "Log an Achievement",
      ctaAction: "quick_log",
    },
    {
      id: "career-portfolio",
      stage: "grow",
      number: "04",
      title: "Certifications, Products & Career Plan",
      subtitle: "Track credentials, shipped products, and actionable career goals.",
      summary:
        "Dedicated tabs inside My Logbook let you maintain shipped products, technical certifications, and career goals with step-by-step checklists.",
      whatItSolvesTitle: "Beyond day-job bullets",
      whatItSolves:
        "Gives structured visibility to side products, cloud/technical certifications, and active growth goals, turning achieved goals into verified records in one click.",
      howToTitle: "What each tab supports",
      steps: [
        {
          title: "Products & Projects",
          desc: "Add title, tagline, live URL, repository URL, stack, and linked achievements.",
        },
        {
          title: "Technical Certifications",
          desc: "Store issuer, issue/expiration dates, credential ID/URL, and verified skills.",
        },
        {
          title: "Career Plan",
          desc: "Track active or achieved goals with checklists; once completed, convert any goal into a Certification or Achievement in one click.",
        },
      ],
      keyRulesTitle: "Visibility controls",
      keyRules: [
        "Products and Certifications each have an independent public/private toggle for your Showcase.",
        "Career Plan goals stay strictly private in your personal workspace.",
      ],
      keywords: ["certifications", "products", "portfolio", "career plan", "goals", "checklist"],
      ctaLabel: "Open My Logbook",
      ctaAction: "timeline",
    },
    {
      id: "revisions-trash",
      stage: "grow",
      number: "05",
      title: "Revision History, Visual Diff & Trash",
      subtitle: "Automatic versioning, side-by-side diffs, and safe recovery.",
      summary:
        "Every meaningful edit to an achievement or experience saves a revision snapshot. Deleted items move to Trash first so nothing is lost by mistake.",
      whatItSolvesTitle: "Edit freely without losing older wording",
      whatItSolves:
        "Compare word- and line-level changes between any two revisions and restore earlier phrasing or deleted entries anytime.",
      howToTitle: "How to inspect or restore history",
      steps: [
        {
          title: "Open History on any log or experience",
          desc: "Browse past versions with automatic summaries of which fields changed.",
        },
        {
          title: "Inspect the Visual Diff",
          desc: "Review additions and removals before restoring an older snapshot.",
        },
        {
          title: "Recover from Trash",
          desc: "Open the Trash tab inside your logbook to restore deleted items or permanently purge them.",
        },
      ],
      keyRulesTitle: "Versioning behavior",
      keyRules: [
        "Whitespace-only edits do not create noisy duplicate revisions.",
        "Restoring an older version appends a new traceable snapshot without erasing history.",
      ],
      keywords: ["history", "revisions", "diff", "compare", "restore", "trash", "recovery"],
      ctaLabel: "Open Logbook History",
      ctaAction: "timeline",
    },
    {
      id: "offers-match",
      stage: "apply",
      number: "06",
      title: "Job Offers, Honest Match & Free/Pro Limits",
      subtitle: "Evaluate roles against verified evidence and track your pipeline.",
      summary:
        "Save any job lead (URL, full description, or quick note), inspect requirement alignment, curate a tailored resume selection, and track application status.",
      whatItSolvesTitle: "Zero fabrication & plain-language clarity",
      whatItSolves:
        "Instead of inflating match scores or injecting missing keywords, GoalRecall separates proven evidence, adjacent experience, and true gaps.",
      howToTitle: "Workflow in Offers & Match",
      steps: [
        {
          title: "1. Save an offer (even with only a URL)",
          desc: "Tolerant ingestion accepts a link or brief note without forcing fields, starting in Saved status.",
        },
        {
          title: "2. Review Requirement Analysis",
          desc: "See the dynamic summary ('X of Y detected requirements backed by your history') and refine requirements manually anytime.",
        },
        {
          title: "3. Curate your Resume Selection",
          desc: "Choose which real experiences, logs, and skills to highlight. Items listed under Missing never enter your resume automatically.",
        },
        {
          title: "4. Update pipeline status",
          desc: "Track progress across Saved, Applied, Interviewing, Advanced, Rejected, and Archived.",
        },
      ],
      keyRulesTitle: "Free Plan Limit (Graceful Downgrade)",
      keyRules: [
        "Free accounts allow up to 3 active (non-archived) offers with custom resume curations.",
        "If you previously created more (for example, 5), all prior curations and gap analyses stay intact and readable.",
        "Archive older curated offers to free up a Free slot, or upgrade to Pro for unlimited active curations.",
      ],
      keywords: ["offers", "jobs", "match", "requirements", "gaps", "missing", "free", "pro", "archive", "pipeline", "saved", "applied"],
      ctaLabel: "Open Offers & Match",
      ctaAction: "offers",
    },
    {
      id: "cv-export",
      stage: "apply",
      number: "07",
      title: "Focused Resume Export (PDF & Word)",
      subtitle: "Generate clean vector PDFs, DOCX files, and Markdown in seconds.",
      summary:
        "Export your base resume from the top bar or launch a focused export pre-filtered from any offer in Offers & Match.",
      whatItSolvesTitle: "One verified source, clean recruiter-ready formats",
      whatItSolves:
        "Eliminates formatting drift across manual files while keeping every tailored resume aligned with your real history.",
      howToTitle: "How to export",
      steps: [
        {
          title: "Choose Base Resume or Offer-focused export",
          desc: "Launching from an offer pre-loads the experiences, logs, and skills you selected for that role.",
        },
        {
          title: "Review headline, summary, and order",
          desc: "Adjust contact info, role headline, visible companies, and highlighted skills.",
        },
        {
          title: "Pick template & format",
          desc: "Switch between ATS and Executive layouts and download as vector PDF, Word (.docx), or Markdown.",
        },
      ],
      keyRulesTitle: "Export safeguards",
      keyRules: [
        "Deleted items and logs with 'Include in Resume' turned off are excluded automatically.",
        "Exported PDFs contain selectable vector text suitable for ATS parsers.",
      ],
      keywords: ["export", "resume", "cv", "pdf", "docx", "word", "markdown", "ats", "executive"],
      ctaLabel: "Export Resume",
      ctaAction: "cv_export",
    },
    {
      id: "qa-bank",
      stage: "apply",
      number: "08",
      title: "Global Q&A Bank",
      subtitle: "Write your real interview and screening answers once, reuse anywhere.",
      summary:
        "The Global Q&A Bank permanently stores application and interview questions alongside your own verified answers—independent of individual job offers.",
      whatItSolvesTitle: "Stop rewriting the same screening answers",
      whatItSolves:
        "Recruiters repeatedly ask about availability, rates, stack depth, and past projects. Deterministic Spanish/English matching finds exact or similar saved questions without AI-generated fluff.",
      howToTitle: "Using Q&A from /qa-bank or inside any Offer",
      steps: [
        {
          title: "Access from any Offer or Global View",
          desc: "Use the dedicated Questions (Q&A) tab inside an offer or open the Global Q&A Bank (/qa-bank).",
        },
        {
          title: "Paste or type a question",
          desc: "Matching normalizes casing, accents, and punctuation ('What is your availability?' matches 'what is your availability').",
        },
        {
          title: "Copy, update globally, or save a variant",
          desc: "Copy answers in one click (tracking usage count). On exact matches, choose whether to update the global answer or save a separate variant.",
        },
      ],
      keyRulesTitle: "Q&A Bank guarantees",
      keyRules: [
        "Permanent storage (graceful downgrade): entries are never deleted if your plan changes.",
        "Only question and answer are required; tags and source offer metadata are optional.",
        "Zero LLM guesswork: every answer is authored and approved by you.",
      ],
      keywords: ["qa", "q&a", "bank", "questions", "answers", "screening", "duplicates", "variant", "copy"],
      ctaLabel: "Open Q&A Bank",
      ctaAction: "qa_bank",
    },
    {
      id: "privacy-backup-faq",
      stage: "share",
      number: "09",
      title: "Public Showcase, Inbox, Backup & FAQ",
      subtitle: "Share selectively, receive recruiter messages, and own your data.",
      summary:
        "Manage your public profile at /u/handle, read incoming recruiter notes in Inbox, export full JSON backups, and submit feedback through the embedded widget.",
      whatItSolvesTitle: "Visibility without exposing confidential work",
      whatItSolves:
        "Your Private Vault remains isolated. Only achievements, products, and certifications marked public appear on your Showcase and in First Mate answers.",
      howToTitle: "Managing sharing and data ownership",
      steps: [
        {
          title: "Publish your /u/handle showcase",
          desc: "Claim a public handle in Share/Settings and mark only approved achievements as public.",
        },
        {
          title: "Receive messages in your Private Inbox",
          desc: "Recruiters can leave opportunities via your showcase without exposing your personal inbox until you reply.",
        },
        {
          title: "Download or restore JSON backups",
          desc: "Export your complete career dataset (companies, logs, certifications, goals, offers, and Q&A) or restore it from Settings anytime.",
        },
        {
          title: "Send product feedback (Myfeedin Widget)",
          desc: "Use the bottom-right widget to report bugs or suggest features—works for both signed-in users and public visitors.",
        },
      ],
      keyRulesTitle: "Privacy commitments",
      keyRules: [
        "Zero Lock-In: open JSON portability at any time.",
        "The feedback widget never reads private vault logs, offers, or Q&A entries.",
      ],
      keywords: ["showcase", "public", "privacy", "vault", "inbox", "json", "backup", "myfeedin", "feedback", "faq"],
      ctaLabel: "Open Public Showcase",
      ctaAction: "public_deck",
    },
  ],
  overviewMap: {
    title: "Three pillars of GoalRecall",
    pillars: [
      {
        title: "Private Vault (SSOT)",
        desc: "Companies, metric-backed logs, certifications, goals, and Q&A Bank in one account.",
      },
      {
        title: "Honest Job Search",
        desc: "Evidence-backed requirement matching and ATS PDF/Word export with zero fabrication.",
      },
      {
        title: "Showcase & Ownership",
        desc: "Selective /u/handle portfolio, private Inbox, and complete JSON portability.",
      },
    ],
  },
  aiExample: {
    title: "Real example: rough note to Google XYZ & STAR",
    copyBtn: "Copy XYZ result",
    copiedBtn: "Copied",
    beforeLabel: "Rough quick note",
    beforeText: "Fixed Redis cache in payments because peak traffic made endpoints slow.",
    afterLabel: "Google XYZ phrasing",
    afterText:
      "Reduced payment gateway p99 latency by 34% during peak traffic, as measured by Datadog and Prometheus, by redesigning the distributed cache layer with Redis Cluster.",
    xyzTitle: "Google XYZ Structure",
    xyzFormula: "Accomplished [X: impact], as measured by [Y: metric], by doing [Z: technical action]",
    starTitle: "STAR Interview Breakdown",
    starItems: [
      { letter: "S", label: "Situation", desc: "Business or technical context and bottleneck." },
      { letter: "T", label: "Task", desc: "Concrete goal and constraints." },
      { letter: "A", label: "Action", desc: "Architecture decisions and hands-on execution." },
      { letter: "R", label: "Result", desc: "Verifiable measurable impact." },
    ],
  },
  offersMatrix: {
    title: "Labels & Pipeline Statuses in Offers & Match",
    subtitle: "Clear human wording so you always know what your history supports and where each application stands.",
    metrics: [
      {
        label: "In your history",
        meaning: "Requirements backed by real evidence in your logbook ready for your resume.",
      },
      {
        label: "Adjacent experience",
        meaning: "Equivalent stack or role you can speak to, even if not an exact keyword match.",
      },
      {
        label: "Missing",
        meaning: "Not in your history and never fabricated or auto-added to your resume.",
      },
    ],
    statusesTitle: "The 6 pipeline statuses",
    statuses: [
      { name: "Saved", desc: "New lead captured for requirement review." },
      { name: "Applied", desc: "Application submitted with your resume." },
      { name: "Interviewing", desc: "Active interview stages underway." },
      { name: "Advanced", desc: "Final rounds, offer, or terms review." },
      { name: "Rejected", desc: "Role closed or candidacy declined." },
      { name: "Archived", desc: "Set aside by you; frees up a Free curation slot without deleting data." },
    ],
    freePlanNote:
      "Active Free limit: up to 3 non-archived offers with custom resume selections. Any earlier curations beyond 3 stay intact and visible (graceful downgrade); archive older ones or upgrade to Pro for unlimited tailored versions.",
  },
  faq: {
    title: "Frequently Asked Questions",
    subtitle: "Straightforward answers on privacy, Free/Pro limits, offers, and data ownership.",
    items: [
      {
        q: "What does 'You keep X prior curations intact (active Free limit: 3)' mean?",
        a: "Your account is on the Free tier (which allows up to 3 active non-archived offers with custom resume selections) and you already have more than 3 saved. Nothing is deleted and all gap analyses stay readable—archive older curated offers to free slots or upgrade to Pro.",
      },
      {
        q: "Does GoalRecall ever inject missing requirements into my exported resume?",
        a: "No. Items marked Missing are shown solely so you see real gaps before applying. They are never added to your resume automatically.",
      },
      {
        q: "Are Global Q&A Bank entries deleted if I archive or delete a job offer?",
        a: "No. The Q&A Bank lives in a standalone global collection. Source offer titles are kept only as optional historical context.",
      },
      {
        q: "Does the Q&A Bank use AI to write answers for me?",
        a: "No. Every answer is authored and edited by you. Duplicate and similarity detection runs deterministically using normalized text and bilingual ES/EN keyword matching.",
      },
      {
        q: "Can private achievements ever leak into my Public Showcase?",
        a: "No. Only items explicitly marked public are projected to your /u/handle showcase.",
      },
      {
        q: "How do I back up all my data outside GoalRecall?",
        a: "Open Settings and click Export JSON to download your complete history—experiences, logs, certifications, goals, offers, and Q&A entries—in a standard file.",
      },
    ],
  },
  footerReady: {
    title: "Ready to record your next win?",
    subtitle: "Capture measurable impact in 40 seconds and reuse it across resumes, offers, and interviews.",
    btn: "New Achievement (⌘K)",
  },
};
