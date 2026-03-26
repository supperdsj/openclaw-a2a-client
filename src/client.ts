import type {
  AuthConfig,
  SendMessageParams,
  A2AResponse,
  JsonRpcRequest,
  JsonRpcResponse,
  Part,
  Task,
  MessageResponse,
} from "./types.ts";
import { buildHeaders } from "./discover.ts";

const DEFAULT_TIMEOUT_MS = 30_000;

function extractTextFromParts(parts: Part[]): string {
  return parts
    .filter((p): p is { kind: "text"; text: string } => p.kind === "text")
    .map((p) => p.text)
    .join("\n");
}

function parseA2AResult(result: Task | MessageResponse): A2AResponse {
  if (result.kind === "task") {
    const task = result;
    const textSegments: string[] = [];

    if (task.artifacts) {
      for (const artifact of task.artifacts) {
        const text = extractTextFromParts(artifact.parts);
        if (text) textSegments.push(text);
      }
    }

    if (textSegments.length === 0 && task.status?.message) {
      const text = extractTextFromParts(task.status.message.parts);
      if (text) textSegments.push(text);
    }

    return {
      kind: "task",
      text: textSegments.join("\n") || "(no text content in response)",
      taskId: task.id,
      contextId: task.contextId,
      status: task.status?.state,
      raw: result,
    };
  }

  const msg = result;
  return {
    kind: "message",
    text: extractTextFromParts(msg.parts) || "(no text content in response)",
    raw: result,
  };
}

export async function sendMessage(
  agentUrl: string,
  params: SendMessageParams,
  auth?: AuthConfig,
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<A2AResponse> {
  const normalizedUrl = agentUrl.replace(/\/+$/, "");
  const messageId = crypto.randomUUID();

  const rpcRequest: JsonRpcRequest = {
    jsonrpc: "2.0",
    id: messageId,
    method: "message/send",
    params: {
      message: {
        role: "user",
        parts: [{ kind: "text", text: params.message }],
        messageId,
      },
      configuration: {
        acceptedOutputModes: ["text/plain", "application/json"],
      },
      ...(params.contextId && { contextId: params.contextId }),
      ...(params.taskId && { taskId: params.taskId }),
    },
  };

  const headers: Record<string, string> = {
    ...buildHeaders(auth),
    "Content-Type": "application/json",
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(normalizedUrl, {
      method: "POST",
      headers,
      body: JSON.stringify(rpcRequest),
      signal: controller.signal,
    });

    if (!response.ok) {
      const body = await response.text().catch(() => "");
      throw new Error(
        `A2A request failed: ${response.status} ${response.statusText}${body ? ` — ${body}` : ""}`,
      );
    }

    const json = (await response.json()) as JsonRpcResponse;

    if (json.error) {
      throw new Error(
        `A2A JSON-RPC error [${json.error.code}]: ${json.error.message}${
          json.error.data ? ` (${JSON.stringify(json.error.data)})` : ""
        }`,
      );
    }

    if (!json.result) {
      throw new Error("A2A response missing result");
    }

    return parseA2AResult(json.result);
  } catch (error: unknown) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new Error(`A2A request to ${normalizedUrl} timed out (${timeoutMs}ms)`);
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
