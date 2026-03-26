// ── A2A Protocol Types ──

export interface AgentCard {
  name: string;
  description?: string;
  url: string;
  version?: string;
  capabilities?: {
    streaming?: boolean;
    pushNotifications?: boolean;
  };
  skills?: AgentSkill[];
  defaultInputModes?: string[];
  defaultOutputModes?: string[];
}

export interface AgentSkill {
  id: string;
  name: string;
  description?: string;
  tags?: string[];
  examples?: string[];
}

export interface TextPart {
  kind: "text";
  text: string;
}

export interface FilePart {
  kind: "file";
  file: {
    name?: string;
    mimeType?: string;
    bytes?: string;
    uri?: string;
  };
}

export interface DataPart {
  kind: "data";
  data: Record<string, unknown>;
}

export type Part = TextPart | FilePart | DataPart;

export interface Message {
  role: "user" | "agent";
  parts: Part[];
  messageId?: string;
}

export interface Artifact {
  artifactId?: string;
  name?: string;
  parts: Part[];
}

export interface TaskStatus {
  state: "submitted" | "working" | "input-required" | "completed" | "failed" | "canceled";
  timestamp?: string;
  message?: Message;
}

export interface Task {
  kind: "task";
  id: string;
  contextId?: string;
  status: TaskStatus;
  artifacts?: Artifact[];
  messages?: Message[];
}

export interface MessageResponse {
  kind: "message";
  messageId: string;
  role: "agent";
  parts: Part[];
}

export type A2AResult = Task | MessageResponse;

// ── JSON-RPC Types ──

export interface JsonRpcRequest {
  jsonrpc: "2.0";
  id: string | number;
  method: string;
  params?: unknown;
}

export interface JsonRpcResponse {
  jsonrpc: "2.0";
  id: string | number;
  result?: A2AResult;
  error?: JsonRpcError;
}

export interface JsonRpcError {
  code: number;
  message: string;
  data?: unknown;
}

// ── Plugin Config Types ──

export interface AuthConfig {
  type: "bearer";
  token?: string;
  tokenEnv?: string;
}

export interface PeerConfig {
  name: string;
  url: string;
  auth?: AuthConfig;
  description?: string;
}

export interface PluginConfig {
  peers?: PeerConfig[];
  timeoutMs?: number;
}

// ── Client Types ──

export interface SendMessageParams {
  message: string;
  contextId?: string;
  taskId?: string;
}

export interface A2AResponse {
  kind: "task" | "message";
  text: string;
  taskId?: string;
  contextId?: string;
  status?: string;
  raw: unknown;
}
