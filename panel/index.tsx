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

const artifacts = atom<Artifact[] | null>(null);
const installed = atom<boolean | null>(null);
const busy = atom<string | null>(null);
const note = atom<{ tone: "danger" | "neutral"; text: string } | null>(null);

const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

async function load() {
  try {
    const [status, listing] = await Promise.all([
      plugin.request("inplain.status", {}, { timeoutMs: 15_000 }) as Promise<{ installed: boolean; error: string | null }>,
      plugin.request("inplain.list", {}, { timeoutMs: 30_000 }) as Promise<{ artifacts: Artifact[]; error: string | null }>,
    ]);
    set(installed, status.installed);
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
  const hasCli = read(installed);
  const shown = read(note);
  if (rows === null && hasCli === null) return <Spinner label="Loading Inplain" />;
  return (
    <Stack gap="md">
      <Row justify="between" align="center">
        <Row gap="xs" align="center">
          <Badge tone={hasCli ? "success" : "neutral"}>{hasCli ? "Connected" : "CLI needed"}</Badge>
          {rows ? <Text muted size="xs">{rows.length} artifacts</Text> : null}
        </Row>
        <IconButton icon="refresh" label="Refresh" variant="ghost" size="sm" onPress={() => void load()} />
      </Row>
      {shown ? <Text tone={shown.tone === "danger" ? "danger" : undefined} muted={shown.tone !== "danger"} size="sm">{shown.text}</Text> : null}
      {!hasCli ? (
        <Callout tone="neutral" title="Install and sign in">
          <Stack gap="xs">
            <Text size="sm">The plugin uses the Inplain CLI already shared by the web app and MCP server.</Text>
            <Code block>npm i -g @inplain/cli{"\n"}plain login</Code>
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
