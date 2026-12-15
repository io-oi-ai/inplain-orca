# Inplain for Orca

[中文](README.zh-CN.md)

Inplain for Orca gives agents the Inplain MCP tools for creating and editing decks, documents, and dashboards, plus a native sidebar for opening and sharing the results.

## Install

Requirements: Orca 1.4.276+, Node.js 20+, and the Inplain CLI.

```bash
npm i -g @inplain/cli
plain login
orca plugin install io-oi-ai/inplain-orca
```

To develop from a source checkout:

```bash
cd /path/to/inplain-orca
orca plugin validate .
orca plugin dev load .
```

Orca prints an approval fingerprint for this `trusted-worker` plugin. Review it, then repeat the command with the printed `--approve` value.

## Connect agents

In Orca Settings → MCP servers, add a command server:

- Name: `inplain`
- Command: `plain`
- Arguments: `mcp`
- Share one process across agents: off

The agent receives Inplain's `generate_artifact`, `edit_artifact`, and `export` tools. Generated artifacts are shareable web pages; Office export remains available as a fallback.

`generate_artifact` saves new work to the signed-in Inplain workspace by default, so it appears in this sidebar. Pass the returned document ID back to `edit_artifact` to update the same artifact.

## What the sidebar does

- Lists the latest 50 artifacts from the signed-in Inplain workspace.
- Distinguishes a missing CLI, signed-out session, and expired login instead of showing a false connected state.
- Opens an artifact in the Inplain web app.
- Creates and opens a snapshot share link.
- Lets custom/self-hosted deployments override the site URL and CLI path.

The plugin never stores the Inplain API key. Authentication remains in the CLI config created by `plain login`.
