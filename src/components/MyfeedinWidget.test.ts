import { describe, expect, test } from "bun:test";
import {
  DEFAULT_MYFEEDIN_SCRIPT_URL,
  resolveMyfeedinConfig,
  resolveMyfeedinUserPayload,
  shouldEnableAutoErrorCapture,
  syncMyfeedinWidgetElement,
} from "./MyfeedinWidget";

describe("MyfeedinWidget config & privacy helpers", () => {
  test("returns null when VITE_MYFEEDIN_PROJECT_ID is missing or blank", () => {
    expect(resolveMyfeedinConfig({})).toBeNull();
    expect(resolveMyfeedinConfig({ projectId: "" })).toBeNull();
    expect(resolveMyfeedinConfig({ projectId: "   " })).toBeNull();
  });

  test("falls back to official widget URL and origin when only projectId is provided", () => {
    const config = resolveMyfeedinConfig({ projectId: "proj_123" });
    expect(config).toEqual({
      projectId: "proj_123",
      scriptUrl: DEFAULT_MYFEEDIN_SCRIPT_URL,
      host: "https://myfeedin.com",
    });
  });

  test("supports custom script URL and rejects invalid or unsafe protocols", () => {
    const custom = resolveMyfeedinConfig({
      projectId: "proj_123",
      scriptUrl: "https://feedback.example.com/embed.js",
    });
    expect(custom).toEqual({
      projectId: "proj_123",
      scriptUrl: "https://feedback.example.com/embed.js",
      host: "https://feedback.example.com",
    });

    expect(
      resolveMyfeedinConfig({
        projectId: "proj_123",
        scriptUrl: "javascript:alert(1)",
      })
    ).toBeNull();

    expect(
      resolveMyfeedinConfig({
        projectId: "proj_123",
        scriptUrl: "not-a-valid-url",
      })
    ).toBeNull();
  });

  test("returns empty payload for anonymous or demo users and only email/name for authenticated users", () => {
    expect(resolveMyfeedinUserPayload(null)).toEqual({});
    expect(resolveMyfeedinUserPayload(undefined)).toEqual({});
    expect(
      resolveMyfeedinUserPayload({
        email: "demo@example.com",
        name: "Demo User",
        isDemoUser: true,
      })
    ).toEqual({});

    expect(
      resolveMyfeedinUserPayload({
        email: "  dev@example.com ",
        name: " Ada Lovelace ",
        isDemoUser: false,
      })
    ).toEqual({
      email: "dev@example.com",
      name: "Ada Lovelace",
    });
  });

  test("syncs both user-email and data-user-email and refreshes custom element render on session changes", () => {
    const attrs = new Map<string, string>();
    let renderCalls = 0;
    let listenerCalls = 0;

    const fakeWidget = {
      getAttribute: (name: string) => attrs.get(name) ?? null,
      setAttribute: (name: string, value: string) => attrs.set(name, value),
      removeAttribute: (name: string) => attrs.delete(name),
      render: () => {
        renderCalls += 1;
      },
      setupEventListeners: () => {
        listenerCalls += 1;
      },
    } as unknown as Element;

    syncMyfeedinWidgetElement(fakeWidget, { email: "ada@example.com", name: "Ada" });
    expect(attrs.get("user-email")).toBe("ada@example.com");
    expect(attrs.get("data-user-email")).toBe("ada@example.com");
    expect(attrs.get("user-name")).toBe("Ada");
    expect(attrs.get("data-user-name")).toBe("Ada");
    expect(renderCalls).toBe(1);
    expect(listenerCalls).toBe(1);

    syncMyfeedinWidgetElement(fakeWidget, {});
    expect(attrs.has("user-email")).toBe(false);
    expect(attrs.has("data-user-email")).toBe(false);
    expect(attrs.has("user-name")).toBe(false);
    expect(attrs.has("data-user-name")).toBe(false);
    expect(renderCalls).toBe(2);
    expect(listenerCalls).toBe(2);
  });

  test("enables auto error capture only in production outside localhost and outside public showcase mode", () => {
    expect(
      shouldEnableAutoErrorCapture({ isProd: true, hostname: "goalrecall.app", showcaseSlug: null })
    ).toBe(true);
    expect(
      shouldEnableAutoErrorCapture({ isProd: false, hostname: "goalrecall.app", showcaseSlug: null })
    ).toBe(false);
    expect(
      shouldEnableAutoErrorCapture({ isProd: true, hostname: "localhost", showcaseSlug: null })
    ).toBe(false);
    expect(
      shouldEnableAutoErrorCapture({ isProd: true, hostname: "127.0.0.1", showcaseSlug: null })
    ).toBe(false);
    expect(
      shouldEnableAutoErrorCapture({ isProd: true, hostname: "goalrecall.app", showcaseSlug: "ada" })
    ).toBe(false);
  });
});
