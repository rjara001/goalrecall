export type AuditSeverity = "critical" | "warning" | "suggestion";

export type AuditDimension = "dates" | "achievements" | "concepts" | "links";

export type AuditSource = "deterministic" | "ai";

export type AuditEntityKind =
  | "experience"
  | "log"
  | "product"
  | "certification"
  | "career_goal"
  | "profile"
  | "cv";

export interface AuditEntityRef {
  kind: AuditEntityKind;
  id: string;
  label: string;
  sublabel?: string;
}

export type AuditQuickFixAction =
  | {
      type: "unlink_log_experience";
      logId: string;
    }
  | {
      type: "reassign_log_experience";
      logId: string;
      targetExperienceId: string;
    }
  | {
      type: "prune_product_achievements";
      productId: string;
      validAchievementIds: string[];
    }
  | {
      type: "unlink_goal_certification";
      goalId: string;
    }
  | {
      type: "align_logs_to_experience_range";
      experienceId: string;
      experienceLabel: string;
      periodLabel: string;
      updates: Array<{
        logId: string;
        currentDate: string;
        targetDate: string;
      }>;
    };

export interface AuditQuickFix {
  id: string;
  label: string;
  description: string;
  action: AuditQuickFixAction;
}

export interface AuditFinding {
  id: string;
  ruleId: string;
  /** Stable identifier of rule + involved entities (for persistent dismissal matching) */
  findingKey: string;
  /** Hash/fingerprint of the underlying values so modified records re-trigger if changed */
  fingerprint: string;
  severity: AuditSeverity;
  dimension: AuditDimension;
  source: AuditSource;
  title: string;
  explanation: string;
  recommendation: string;
  periodLabel?: string;
  entities: AuditEntityRef[];
  quickFix?: AuditQuickFix;
}

export interface AuditDismissal {
  id: string;
  userId: string;
  findingKey: string;
  fingerprint: string;
  title: string;
  dimension: AuditDimension;
  severity: AuditSeverity;
  createdAt: number;
}

export interface AuditSummaryStats {
  totalActive: number;
  criticalCount: number;
  warningCount: number;
  suggestionCount: number;
  dismissedCount: number;
  byDimension: Record<AuditDimension, number>;
}
