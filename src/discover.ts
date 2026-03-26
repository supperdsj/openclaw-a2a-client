import type { AgentCard, AuthConfig } from "./types.ts";

function resolveToken(auth?: AuthConfig): string | undefined {
  if (!auth) return undefined;
  if (auth.token) return auth.token;
  if (auth.tokenEnv) return process.env[auth.tokenEnv];
  return undefined;
}

function buildHeaders(auth?: AuthConfig): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  const token = resolveToken(auth);
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  return headers;
}

export async function discoverAgent(
  baseUrl: string,
  auth?: AuthConfig,
  timeoutMs = 10000,
): Promise<AgentCard> {
  const normalizedBase = baseUrl.replace(/\/+$/, "");
  const wellKnownUrl = `${normalizedBase}/.well-known/agent.json`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(wellKnownUrl, {
      method: "GET",
      headers: buildHeaders(auth),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(
        `Failed to fetch Agent Card from ${wellKnownUrl}: ${response.status} ${response.statusText}`,
      );
    }

    const card = (await response.json()) as AgentCard;

    if (!card.name) {
      throw new Error(`Invalid Agent Card from ${wellKnownUrl}: missing "name" field`);
    }
    if (!card.url) {
      card.url = normalizedBase;
    }

    return card;
  } catch (error: unknown) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new Error(`Timeout discovering agent at ${wellKnownUrl} (${timeoutMs}ms)`);
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export { resolveToken, buildHeaders };
