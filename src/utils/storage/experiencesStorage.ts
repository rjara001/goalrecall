import { LogEntry, WorkExperience } from "../../types";
import { clampDateToExperienceRange } from "../experienceDateUtils";
import { notifyCloudSync, workspaceState } from "./workspaceState";

export interface ReassignedLogBackup {
  logId: string;
  previousExperienceId?: string;
  previousClient: string;
  previousDate: string;
}

const REASSIGN_BACKUP_PREFIX = "goalrecall_exp_reassign_backup_";
const inMemoryReassignBackup = new Map<string, ReassignedLogBackup[]>();

export const saveExperienceReassignmentBackup = (
  expId: string,
  entries: ReassignedLogBackup[]
): void => {
  if (!expId) return;
  if (entries.length === 0) {
    clearExperienceReassignmentBackup(expId);
    return;
  }
  inMemoryReassignBackup.set(expId, entries);
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(
        `${REASSIGN_BACKUP_PREFIX}${expId}`,
        JSON.stringify(entries)
      );
    }
  } catch {
    // Ignore storage quota / SSR errors; in-memory fallback remains active
  }
};

export const getExperienceReassignmentBackup = (
  expId: string
): ReassignedLogBackup[] => {
  if (!expId) return [];
  const mem = inMemoryReassignBackup.get(expId);
  if (mem) return mem;
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      const raw = window.localStorage.getItem(`${REASSIGN_BACKUP_PREFIX}${expId}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed as ReassignedLogBackup[];
        }
      }
    }
  } catch {
    // Ignore malformed JSON or unavailable storage
  }
  return [];
};

export const clearExperienceReassignmentBackup = (expId: string): void => {
  if (!expId) return;
  inMemoryReassignBackup.delete(expId);
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.removeItem(`${REASSIGN_BACKUP_PREFIX}${expId}`);
    }
  } catch {
    // Ignore storage errors
  }
};

export const getStoredExperiences = (_userId?: string): WorkExperience[] => {
  return workspaceState.experiences;
};

export const saveExperiences = (experiences: WorkExperience[]): void => {
  workspaceState.experiences = experiences;
  notifyCloudSync();
};

export const addExperience = (
  exp: Omit<WorkExperience, "id" | "createdAt" | "updatedAt">
): WorkExperience => {
  const experiences = getStoredExperiences();
  const newExp: WorkExperience = {
    ...exp,
    id: "exp-" + Date.now() + "-" + Math.random().toString(36).substring(2, 6),
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  saveExperiences([newExp, ...experiences]);
  return newExp;
};

export const updateExperience = (updatedExp: WorkExperience): void => {
  const experiences = getStoredExperiences();
  const index = experiences.findIndex((e) => e.id === updatedExp.id);
  if (index !== -1) {
    const oldCompany = experiences[index].company;
    experiences[index] = { ...updatedExp, updatedAt: Date.now() };
    saveExperiences(experiences);

    if (oldCompany !== updatedExp.company) {
      let hasChanges = false;
      const updatedLogs = workspaceState.logs.map((l) => {
        if (l.experienceId === updatedExp.id) {
          hasChanges = true;
          return { ...l, client: updatedExp.company, updatedAt: Date.now() };
        }
        return l;
      });
      if (hasChanges) {
        workspaceState.logs = updatedLogs;
        notifyCloudSync();
      }
    }
  }
};

export const deleteExperience = (id: string): void => {
  const experiences = getStoredExperiences();
  const filtered = experiences.filter((e) => e.id !== id);
  saveExperiences(filtered);

  const personal = filtered.find((e) => e.isPersonalProjects) || filtered[0];
  if (personal) {
    let hasChanges = false;
    const updatedLogs = workspaceState.logs.map((l) => {
      if (l.experienceId === id) {
        hasChanges = true;
        return {
          ...l,
          experienceId: personal.id,
          client: personal.company,
          date: clampDateToExperienceRange(l.date, personal),
          updatedAt: Date.now(),
        };
      }
      return l;
    });
    if (hasChanges) {
      workspaceState.logs = updatedLogs;
      notifyCloudSync();
    }
  } else {
    // No remaining experience: remove child logs rather than leaving orphans pointing to deleted exp
    const nextLogs = workspaceState.logs.filter((l) => l.experienceId !== id);
    if (nextLogs.length !== workspaceState.logs.length) {
      workspaceState.logs = nextLogs;
      notifyCloudSync();
    }
  }
};

export const getExperienceById = (id: string): WorkExperience | undefined => {
  return getStoredExperiences().find((e) => e.id === id);
};

export const getLogsForExperience = (experienceId: string): LogEntry[] => {
  return workspaceState.logs.filter((l) => l.experienceId === experienceId);
};
