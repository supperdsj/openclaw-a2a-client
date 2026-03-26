---
name: a2a-client
description: Call external A2A (Agent-to-Agent) protocol agents from OpenClaw. Discover remote agent capabilities and send messages via standard A2A JSON-RPC.
metadata: {"openclaw": {"requires": {}}}
---

# A2A Client Plugin

This plugin enables OpenClaw agents to communicate with external A2A protocol agents.

## Tools

### a2a_discover

Discover a remote A2A agent's capabilities by fetching its Agent Card.

```
a2a_discover(url="https://agent.example.com")
```

Returns: Agent name, description, skills list, capabilities (streaming, push notifications).

### a2a_call

Send a message to a configured A2A agent peer.

```
a2a_call(agent="weather-agent", message="What's the weather in Beijing?")
```

Parameters:
- `agent` (required): Peer name from plugin config
- `message` (required): Text message to send
- `contextId` (optional): For multi-turn conversations
- `taskId` (optional): To continue an existing task

Returns: Agent's text response + taskId/contextId for follow-up.

## Configuration

Add peers in `plugins.entries.a2a-client`:

```json
{
  "peers": [
    {
      "name": "my-agent",
      "url": "https://agent.example.com",
      "auth": { "type": "bearer", "tokenEnv": "MY_AGENT_TOKEN" }
    }
  ]
}
```

## A2A Protocol

[A2A (Agent-to-Agent)](https://github.com/a2aproject/A2A) is an open standard by Google/Linux Foundation for agent interoperability. This plugin implements the client side: Agent Card discovery + message/send JSON-RPC method.
