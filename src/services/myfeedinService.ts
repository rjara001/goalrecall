import { auth } from "../firebase";
import type {
  LogEntry,
  MyfeedinSyncPayload,
  MyfeedinTicketsResponse,
  Product,
  TechnicalCertification,
  UserProfile,
} from "../types";

async function getVerifiedIdToken(): Promise<string | null> {
  const currentUser = auth?.currentUser;
  if (!currentUser) return null;
  try {
    return await currentUser.getIdToken();
  } catch {
    return null;
  }
}

export function buildMyfeedinSyncPayload(params: {
  slug: string;
  userProfile: UserProfile;
  logs: LogEntry[];
  products: Product[];
  certifications: TechnicalCertification[];
}): MyfeedinSyncPayload {
  const publicLogs = params.logs
    .filter((log) => log.isPublic && !log.deletedAt)
    .slice(0, 40)
    .map((log) => ({
      date: log.date,
      client: log.client,
      project: log.project,
      category: log.category,
      title: log.title,
      impact: log.impact,
      tags: log.tags || [],
      howApplied: log.howApplied,
    }));

  const publicProducts = params.products
    .filter((product) => product.isPublic)
    .slice(0, 15)
    .map((product) => ({
      title: product.title,
      tagline: product.tagline,
      description: product.description,
      liveUrl: product.liveUrl,
      repoUrl: product.repoUrl,
      techStack: product.techStack || [],
      badge: product.badge,
    }));

  const publicCertifications = params.certifications
    .filter((cert) => cert.isPublic)
    .slice(0, 15)
    .map((cert) => ({
      name: cert.name,
      issuer: cert.issuer,
      issueDate: cert.issueDate,
      skills: cert.skills || [],
    }));

  return {
    slug: params.slug.trim().toLowerCase(),
    displayName: params.userProfile.name || params.slug,
    role: params.userProfile.title,
    bio: params.userProfile.bio,
    location: params.userProfile.location,
    availabilityStatus: params.userProfile.availabilityStatus,
    skills: params.userProfile.skills,
    socialLinks: {
      ...(params.userProfile.linkedin ? { linkedin: params.userProfile.linkedin } : {}),
      ...(params.userProfile.github ? { github: params.userProfile.github } : {}),
      ...(params.userProfile.socialLinks || {}),
    },
    logs: publicLogs,
    products: publicProducts,
    certifications: publicCertifications,
  };
}

export async function syncPublicPortfolioToMyfeedin(params: {
  slug: string;
  userProfile: UserProfile;
  logs: LogEntry[];
  products: Product[];
  certifications: TechnicalCertification[];
}): Promise<void> {
  if (!params.slug.trim() || params.userProfile.isDemoUser) return;
  const idToken = await getVerifiedIdToken();
  if (!idToken) return;

  const payload = buildMyfeedinSyncPayload(params);
  const res = await fetch("/api/myfeedin/sync", {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || `Myfeedin sync failed (${res.status})`);
  }
}

export async function deactivateMyfeedinAgent(slug: string, hard = false): Promise<void> {
  const cleanSlug = slug.trim().toLowerCase();
  if (!cleanSlug) return;
  const idToken = await getVerifiedIdToken();
  if (!idToken) return;

  const res = await fetch(
    `/api/myfeedin/agent?slug=${encodeURIComponent(cleanSlug)}${hard ? "&hard=true" : ""}`,
    {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
    }
  );

  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || `Myfeedin deactivate failed (${res.status})`);
  }
}

export async function fetchMyfeedinTickets(slug: string): Promise<MyfeedinTicketsResponse> {
  const cleanSlug = slug.trim().toLowerCase();
  if (!cleanSlug) {
    return { tickets: [], total: 0, agentId: "" };
  }

  const idToken = await getVerifiedIdToken();
  if (!idToken) {
    throw new Error("Inicia sesión para consultar los recados recibidos.");
  }

  const res = await fetch(`/api/myfeedin/tickets?slug=${encodeURIComponent(cleanSlug)}`, {
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });

  const data = (await res.json().catch(() => ({}))) as Partial<MyfeedinTicketsResponse> & {
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || `No se pudieron cargar los recados (${res.status})`);
  }

  return {
    tickets: Array.isArray(data.tickets) ? data.tickets : [],
    total: typeof data.total === "number" ? data.total : 0,
    agentId: data.agentId || cleanSlug,
  };
}
