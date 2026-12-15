import {
  atom,
  Badge,
  Button,
  Callout,
  Card,
  Code,
  EmptyState,
  IconButton,
  plugin,
  read,
  Row,
  set,
  shell,
  Spinner,
  Stack,
  Text,
  type PanelContext,
} from "orca";

type Artifact = {
  id: string;
  kind: "deck" | "doc" | "sheet";
  title: string;
  updated_at: string;
};

type ConnectionState = "loading" | "missing_cli" | "signed_out" | "expired" | "connected" | "error";
type Status = { state: Exclude<ConnectionState, "loading">; error: string | null; expiresAt?: string | null };

const artifacts = atom<Artifact[] | null>(null);
const connection = atom<ConnectionState>("loading");
const busy = atom<string | null>(null);
const note = atom<{ tone: "danger" | "neutral"; text: string } | null>(null);

const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

async function load() {
  try {
    const status = (await plugin.request("inplain.status", {}, { timeoutMs: 15_000 })) as Status;
    set(connection, status.state);
    if (status.state !== "connected") {
      set(artifacts, []);
      set(note, status.error ? { tone: "danger", text: status.error } : null);
      return;
    }
    const listing = (await plugin.request("inplain.list", {}, { timeoutMs: 30_000 })) as { artifacts: Artifact[]; error: string | null };
    set(artifacts, listing.artifacts);
    set(note, listing.error ? { tone: "danger", text: listing.error } : null);
  } catch (error) {
    set(note, { tone: "danger", text: message(error) });
  }
}

async function run(key: string, task: () => Promise<void>) {
  set(busy, key);
  set(note, null);
  try {
    await task();
  } catch (error) {
    set(note, { tone: "danger", text: message(error) });
  } finally {
    set(busy, null);
  }
}

async function openArtifact(artifact: Artifact) {
  const result = (await plugin.request("inplain.webUrl", { id: artifact.id })) as { url: string };
  await shell.openExternal(result.url);
}

async function shareArtifact(artifact: Artifact) {
  const result = (await plugin.request("inplain.share", { id: artifact.id }, { timeoutMs: 60_000 })) as { url: string };
  await shell.openExternal(result.url);
  set(note, { tone: "neutral", text: "Share link created and opened." });
}

export function setup(ctx: PanelContext) {
  ctx.subscriptions.push(plugin.on("inplain.changed", () => void load()));
  void load();
}

function ArtifactCard({ artifact }: { artifact: Artifact }) {
  const working = read(busy);
  return (
    <Card title={artifact.title || "Untitled"} description={`${artifact.kind} · ${new Date(artifact.updated_at).toLocaleString()}`}>
      <Row gap="xs" wrap align="center">
        <Badge tone="neutral">{artifact.kind}</Badge>
        <Button size="sm" variant="outline" icon="open-external" disabled={working === `open:${artifact.id}`} onPress={() => void run(`open:${artifact.id}`, () => openArtifact(artifact))}>
          Open
        </Button>
        <Button size="sm" variant="ghost" disabled={working === `share:${artifact.id}`} onPress={() => void run(`share:${artifact.id}`, () => shareArtifact(artifact))}>
          Share
        </Button>
      </Row>
    </Card>
  );
}

export default function Panel() {
  const rows = read(artifacts);
  const state = read(connection);
  const shown = read(note);
  if (state === "loading") return <Spinner label="Loading Inplain" />;
  const ready = state === "connected";
  const statusLabel =
    state === "connected" ? "Connected" :
    state === "expired" ? "Login expired" :
    state === "signed_out" ? "Sign in needed" :
    state === "missing_cli" ? "CLI needed" : "Connection error";
  return (
    <Stack gap="md">
      <Row justify="between" align="center">
        <Row gap="xs" align="center">
          <Badge tone={ready ? "success" : "neutral"}>{statusLabel}</Badge>
          {rows ? <Text muted size="xs">{rows.length} artifacts</Text> : null}
        </Row>
        <IconButton icon="refresh" label="Refresh" variant="ghost" size="sm" onPress={() => void load()} />
      </Row>
      {shown ? <Text tone={shown.tone === "danger" ? "danger" : undefined} muted={shown.tone !== "danger"} size="sm">{shown.text}</Text> : null}
      {!ready ? (
        <Callout tone="neutral" title={state === "missing_cli" ? "Install Inplain" : state === "expired" ? "Your Inplain login expired" : "Sign in to Inplain"}>
          <Stack gap="xs">
            <Text size="sm">
              {state === "missing_cli"
                ? "Install the Inplain CLI, then sign in with the same account you use on the web."
                : "Run plain login to reconnect the CLI, MCP tools, and this sidebar to your Inplain workspace."}
            </Text>
            <Code block>{state === "missing_cli" ? "npm i -g @inplain/cli\nplain login" : "plain login"}</Code>
          </Stack>
        </Callout>
      ) : rows?.length ? (
        <Stack gap="sm">{rows.map((artifact) => <ArtifactCard key={artifact.id} artifact={artifact} />)}</Stack>
      ) : (
        <EmptyState icon="file-text" title="No Inplain artifacts yet" description="Ask an agent to create a deck, document, or dashboard with Inplain." />
      )}
    </Stack>
  );
}
