import { useEffect, useRef } from "react";
import { UserProfile } from "../types";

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
  isHidden?: boolean;
  projectIdOverride?: string;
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

function removeExistingMyfeedinNodes(): void {
  if (typeof document === "undefined") return;

  document.querySelectorAll(MYFEEDIN_SCRIPT_SELECTOR).forEach((node) => {
    node.parentNode?.removeChild(node);
  });

  document.querySelectorAll(MYFEEDIN_WIDGET_TAG).forEach((node) => {
    node.parentNode?.removeChild(node);
  });
}

export function MyfeedinWidget({
  user,
  isHidden = false,
  projectIdOverride,
  scriptUrlOverride,
}: MyfeedinWidgetProps) {
  const isHiddenRef = useRef(isHidden);
  isHiddenRef.current = isHidden;

  const envProjectId =
    projectIdOverride !== undefined
      ? projectIdOverride
      : import.meta.env.VITE_MYFEEDIN_PROJECT_ID;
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
  const userEmail = userPayload.email ?? "";
  const userName = userPayload.name ?? "";

  const userEmailRef = useRef(userEmail);
  userEmailRef.current = userEmail;
  const userNameRef = useRef(userName);
  userNameRef.current = userName;

  useEffect(() => {
    if (!projectId || !scriptUrl || typeof document === "undefined" || !document.body) {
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

    if (userEmailRef.current) {
      script.setAttribute("data-user-email", userEmailRef.current);
    }
    if (userNameRef.current) {
      script.setAttribute("data-user-name", userNameRef.current);
    }

    const handleLoad = () => {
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

    const widgetEl = document.querySelector(MYFEEDIN_WIDGET_TAG);
    syncMyfeedinWidgetElement(
      widgetEl,
      {
        ...(userEmail ? { email: userEmail } : {}),
        ...(userName ? { name: userName } : {}),
      },
      isHidden
    );
  }, [projectId, userEmail, userName, isHidden]);

  return null;
}
