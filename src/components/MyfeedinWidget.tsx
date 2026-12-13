import { useEffect, useRef } from "react";
import { UserProfile } from "../types";
import { APP_VERSION as FALLBACK_APP_VERSION } from "../constants/version";

declare const APP_VERSION: string | undefined;
const currentAppVersion = typeof APP_VERSION !== "undefined" ? APP_VERSION : FALLBACK_APP_VERSION;

declare global {
  interface Window {
    MyfeedinWidget?: {
      setAgent: (agentId: string | null, options?: { fallbackToProject?: boolean }) => void;
      configure: (options: {
        projectId?: string | null;
        agentId?: string | null;
        userEmail?: string | null;
        themeColor?: string | null;
      }) => void;
    };
  }
}

export const DEFAULT_MYFEEDIN_SCRIPT_URL = "https://myfeedin.com/widget.js";
export const MYFEEDIN_WIDGET_TAG = "myfeedin-widget";
export const MYFEEDIN_SCRIPT_MARKER_ATTR = "data-goalrecall-myfeedin";
export const MYFEEDIN_SCRIPT_SELECTOR = `script[${MYFEEDIN_SCRIPT_MARKER_ATTR}="true"]`;

export interface MyfeedinConfig {
  projectId: string;
  scriptUrl: string;
  host: string;
}

export interface MyfeedinUserPayload {
  email?: string;
  name?: string;
}

export interface MyfeedinWidgetProps {
  user?: Pick<UserProfile, "email" | "name" | "isDemoUser"> | null;
  showcaseSlug?: string | null;
  isHidden?: boolean;
  projectIdOverride?: string;
  showcaseProjectIdOverride?: string;
  scriptUrlOverride?: string;
}

export function resolveMyfeedinConfig(env: {
  projectId?: string;
  scriptUrl?: string;
}): MyfeedinConfig | null {
  const projectId = typeof env.projectId === "string" ? env.projectId.trim() : "";
  if (!projectId) {
    return null;
  }

  const rawScriptUrl =
    typeof env.scriptUrl === "string" && env.scriptUrl.trim().length > 0
      ? env.scriptUrl.trim()
      : DEFAULT_MYFEEDIN_SCRIPT_URL;

  try {
    const parsedUrl = new URL(rawScriptUrl);
    if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
      return null;
    }
    return {
      projectId,
      scriptUrl: parsedUrl.toString(),
      host: parsedUrl.origin,
    };
  } catch {
    return null;
  }
}

export function resolveMyfeedinUserPayload(
  user?: Pick<UserProfile, "email" | "name" | "isDemoUser"> | null
): MyfeedinUserPayload {
  if (!user || user.isDemoUser) {
    return {};
  }

  const email = typeof user.email === "string" ? user.email.trim() : "";
  const name = typeof user.name === "string" ? user.name.trim() : "";

  return {
    ...(email ? { email } : {}),
    ...(name ? { name } : {}),
  };
}

export function syncMyfeedinWidgetElement(
  widgetEl: Element | null,
  userPayload: MyfeedinUserPayload,
  isHidden = false
): void {
  if (!widgetEl) return;

  const prevUserEmail = widgetEl.getAttribute("user-email") || "";
  const nextUserEmail = userPayload.email || "";

  if (nextUserEmail) {
    widgetEl.setAttribute("user-email", nextUserEmail);
    widgetEl.setAttribute("data-user-email", nextUserEmail);
  } else {
    widgetEl.removeAttribute("user-email");
    widgetEl.removeAttribute("data-user-email");
  }

  if (userPayload.name) {
    widgetEl.setAttribute("user-name", userPayload.name);
    widgetEl.setAttribute("data-user-name", userPayload.name);
  } else {
    widgetEl.removeAttribute("user-name");
    widgetEl.removeAttribute("data-user-name");
  }

  if ("style" in widgetEl && widgetEl instanceof HTMLElement) {
    widgetEl.style.display = isHidden ? "none" : "";
  }

  if (prevUserEmail !== nextUserEmail) {
    const customEl = widgetEl as Element & {
      render?: () => void;
      setupEventListeners?: () => void;
    };
    if (typeof customEl.render === "function") {
      customEl.render();
      customEl.setupEventListeners?.();
    }
  }
}

function callMyfeedinSetAgent(agentId: string | null): void {
  if (typeof window !== "undefined" && typeof window.MyfeedinWidget?.setAgent === "function") {
    window.MyfeedinWidget.setAgent(agentId);
    return;
  }
  if (typeof document !== "undefined") {
    const widgetEl = document.querySelector(MYFEEDIN_WIDGET_TAG) as
      | (Element & { setAgent?: (id: string | null) => void })
      | null;
    if (typeof widgetEl?.setAgent === "function") {
      widgetEl.setAgent(agentId);
    }
  }
}

function removeExistingMyfeedinNodes(): void {
  if (typeof document === "undefined") return;

  document.querySelectorAll(MYFEEDIN_SCRIPT_SELECTOR).forEach((node) => {
    node.parentNode?.removeChild(node);
  });

  document.querySelectorAll(MYFEEDIN_WIDGET_TAG).forEach((node) => {
    node.parentNode?.removeChild(node);
  });
}

export function shouldEnableAutoErrorCapture(params: {
  isProd: boolean;
  hostname?: string;
  showcaseSlug?: string | null;
}): boolean {
  if (!params.isProd || params.showcaseSlug) {
    return false;
  }
  const hostname = (params.hostname ?? "").trim().toLowerCase();
  if (!hostname || hostname === "localhost" || hostname === "127.0.0.1") {
    return false;
  }
  return true;
}

export function MyfeedinWidget({
  user,
  showcaseSlug = null,
  isHidden = false,
  projectIdOverride,
  showcaseProjectIdOverride,
  scriptUrlOverride,
}: MyfeedinWidgetProps) {
  const isHiddenRef = useRef(isHidden);
  isHiddenRef.current = isHidden;

  const cleanShowcaseSlug =
    typeof showcaseSlug === "string" && showcaseSlug.trim().length > 0
      ? showcaseSlug.trim().toLowerCase()
      : null;

  const supportProjectId =
    projectIdOverride !== undefined
      ? projectIdOverride
      : import.meta.env.VITE_MYFEEDIN_PROJECT_ID;
  const showcaseProjectId =
    showcaseProjectIdOverride !== undefined
      ? showcaseProjectIdOverride
      : import.meta.env.VITE_MYFEEDIN_SHOWCASE_PROJECT_ID;

  const envProjectId = cleanShowcaseSlug ? showcaseProjectId : supportProjectId;
  const envScriptUrl =
    scriptUrlOverride !== undefined
      ? scriptUrlOverride
      : import.meta.env.VITE_MYFEEDIN_SCRIPT_URL;

  const config = resolveMyfeedinConfig({
    projectId: envProjectId,
    scriptUrl: envScriptUrl,
  });
  const userPayload = resolveMyfeedinUserPayload(user);

  const projectId = config?.projectId ?? "";
  const scriptUrl = config?.scriptUrl ?? "";
  const host = config?.host ?? "";
  const userEmail = cleanShowcaseSlug ? "" : (userPayload.email ?? "");
  const userName = cleanShowcaseSlug ? "" : (userPayload.name ?? "");

  const userEmailRef = useRef(userEmail);
  userEmailRef.current = userEmail;
  const userNameRef = useRef(userName);
  userNameRef.current = userName;
  const showcaseSlugRef = useRef<string | null>(cleanShowcaseSlug);
  showcaseSlugRef.current = cleanShowcaseSlug;

  useEffect(() => {
    if (!projectId || !scriptUrl || typeof document === "undefined" || !document.body) {
      removeExistingMyfeedinNodes();
      return;
    }

    removeExistingMyfeedinNodes();

    const script = document.createElement("script");
    script.src = scriptUrl;
    script.async = true;
    script.setAttribute(MYFEEDIN_SCRIPT_MARKER_ATTR, "true");
    script.setAttribute("data-project", projectId);
    script.setAttribute("data-project-id", projectId);
    script.setAttribute("data-position", "bottom-right");
    script.setAttribute("data-color", "#E85D2A");
    script.setAttribute("data-host", host);

    if (showcaseSlugRef.current) {
      script.setAttribute("data-agent", showcaseSlugRef.current);
    }
    if (
      shouldEnableAutoErrorCapture({
        isProd: Boolean(import.meta.env?.PROD),
        hostname: typeof window !== "undefined" ? window.location.hostname : "",
        showcaseSlug: showcaseSlugRef.current,
      })
    ) {
      script.setAttribute("data-auto-error-capture", "true");
      script.setAttribute("data-release", currentAppVersion);
    }
    if (userEmailRef.current) {
      script.setAttribute("data-user-email", userEmailRef.current);
    }
    if (userNameRef.current) {
      script.setAttribute("data-user-name", userNameRef.current);
    }

    const handleLoad = () => {
      if (showcaseSlugRef.current) {
        callMyfeedinSetAgent(showcaseSlugRef.current);
      }
      const widgetEl = document.querySelector(MYFEEDIN_WIDGET_TAG);
      syncMyfeedinWidgetElement(
        widgetEl,
        {
          ...(userEmailRef.current ? { email: userEmailRef.current } : {}),
          ...(userNameRef.current ? { name: userNameRef.current } : {}),
        },
        isHiddenRef.current
      );
    };

    const handleError = () => {
      // Non-blocking: ignore external script network/adblocker failures cleanly.
    };

    script.addEventListener("load", handleLoad);
    script.addEventListener("error", handleError);
    document.body.appendChild(script);

    return () => {
      script.removeEventListener("load", handleLoad);
      script.removeEventListener("error", handleError);
      if (showcaseSlugRef.current) {
        callMyfeedinSetAgent(null);
      }
      if (script.parentNode) {
        script.parentNode.removeChild(script);
      }
      removeExistingMyfeedinNodes();
    };
  }, [projectId, scriptUrl, host]);

  useEffect(() => {
    if (!projectId || typeof document === "undefined") {
      return;
    }

    const scriptEl = document.querySelector(MYFEEDIN_SCRIPT_SELECTOR);
    if (scriptEl) {
      if (cleanShowcaseSlug) {
        scriptEl.setAttribute("data-agent", cleanShowcaseSlug);
      } else {
        scriptEl.removeAttribute("data-agent");
      }
      if (userEmail) {
        scriptEl.setAttribute("data-user-email", userEmail);
      } else {
        scriptEl.removeAttribute("data-user-email");
      }
      if (userName) {
        scriptEl.setAttribute("data-user-name", userName);
      } else {
        scriptEl.removeAttribute("data-user-name");
      }
    }

    if (cleanShowcaseSlug) {
      callMyfeedinSetAgent(cleanShowcaseSlug);
    }

    const widgetEl = document.querySelector(MYFEEDIN_WIDGET_TAG);
    syncMyfeedinWidgetElement(
      widgetEl,
      {
        ...(userEmail ? { email: userEmail } : {}),
        ...(userName ? { name: userName } : {}),
      },
      isHidden
    );
  }, [projectId, cleanShowcaseSlug, userEmail, userName, isHidden]);

  return null;
}
