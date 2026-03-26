import { definePluginEntry } from "openclaw/plugin-sdk/plugin-entry";
import { Type } from "@sinclair/typebox";
import { discoverAgent } from "./src/discover.ts";
import { sendMessage } from "./src/client.ts";
import type { PluginConfig, PeerConfig, AuthConfig } from "./src/types.ts";

const DEFAULT_TIMEOUT_MS = 30_000;

function findPeer(peers: PeerConfig[] | undefined, name: string): PeerConfig | undefined {
  if (!peers) return undefined;
  const lower = name.toLowerCase();
  return peers.find((p) => p.name.toLowerCase() === lower);
}

function formatAgentCard(card: Record<string, unknown>): string {
  const lines: string[] = [];
  lines.push(`Name: ${card.name}`);
  if (card.description) lines.push(`Description: ${card.description}`);
  if (card.url) lines.push(`URL: ${card.url}`);
  if (card.version) lines.push(`Version: ${card.version}`);

  const capabilities = card.capabilities as Record<string, unknown> | undefined;
  if (capabilities) {
    lines.push(`Capabilities: streaming=${capabilities.streaming ?? false}, push=${capabilities.pushNotifications ?? false}`);
  }

  const skills = card.skills as Array<{ id: string; name: string; description?: string }> | undefined;
  if (skills?.length) {
    lines.push(`Skills (${skills.length}):`);
    for (const skill of skills) {
      lines.push(`  - ${skill.name}: ${skill.description ?? "(no description)"}`);
    }
  }

  return lines.join("\n");
}

function toolResult(text: string) {
  return {
    content: [{ type: "text" as const, text }],
    details: {},
  };
}

export default definePluginEntry({
  id: "a2a-client",
  name: "A2A Client",
  description: "Call external A2A (Agent-to-Agent) protocol agents from OpenClaw",

  register(api) {
    const config = (api.pluginConfig ?? {}) as PluginConfig;
    const timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;

    api.registerTool({
      name: "a2a_discover",
      label: "A2A Discover",
      description:
        "Discover an A2A agent's capabilities by fetching its Agent Card from /.well-known/agent.json. " +
        "Returns the agent's name, description, skills, and capabilities.",
      parameters: Type.Object({
        url: Type.String({ description: "Base URL of the A2A agent (e.g. https://agent.example.com)" }),
      }),
      async execute(_id, params) {
        try {
          const card = await discoverAgent(params.url, undefined, timeoutMs);
          return toolResult(formatAgentCard(card as unknown as Record<string, unknown>));
        } catch (error: unknown) {
          const msg = error instanceof Error ? error.message : String(error);
          return toolResult(`Error discovering agent: ${msg}`);
        }
      },
    });

    api.registerTool({
      name: "a2a_call",
      label: "A2A Call",
      description:
        "Send a message to a configured A2A agent peer and get the response. " +
        "The agent name must match a peer in the plugin configuration. " +
        "Returns the agent's text response along with task/context IDs for multi-turn conversations.",
      parameters: Type.Object({
        agent: Type.String({
          description: "Agent name (must match a configured peer name)",
        }),
        message: Type.String({
          description: "Text message to send to the agent",
        }),
        contextId: Type.Optional(
          Type.String({
            description: "Context ID for multi-turn conversations (returned from previous calls)",
          }),
        ),
        taskId: Type.Optional(
          Type.String({
            description: "Task ID to continue an existing task",
          }),
        ),
      }),
      async execute(_id, params) {
        const peer = findPeer(config.peers, params.agent);
        if (!peer) {
          const available = config.peers?.map((p) => p.name).join(", ") || "(none)";
          return toolResult(
            `Agent "${params.agent}" not found in configured peers. Available: ${available}. ` +
              `Use a2a_discover to find agent capabilities first, then add it to the plugin config.`,
          );
        }

        try {
          const auth: AuthConfig | undefined = peer.auth;
          const result = await sendMessage(
            peer.url,
            {
              message: params.message,
              contextId: params.contextId,
              taskId: params.taskId,
            },
            auth,
            timeoutMs,
          );

          const meta: string[] = [];
          if (result.taskId) meta.push(`taskId: ${result.taskId}`);
          if (result.contextId) meta.push(`contextId: ${result.contextId}`);
          if (result.status) meta.push(`status: ${result.status}`);

          const response = meta.length > 0
            ? `${result.text}\n\n---\n${meta.join(" | ")}`
            : result.text;

          return toolResult(response);
        } catch (error: unknown) {
          const msg = error instanceof Error ? error.message : String(error);
          return toolResult(`Error calling agent "${params.agent}" at ${peer.url}: ${msg}`);
        }
      },
    });
  },
});
