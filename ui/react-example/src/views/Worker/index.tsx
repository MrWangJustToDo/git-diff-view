import { SandpackCodeEditor, SandpackLayout, SandpackProvider } from "@codesandbox/sandpack-react";
import { DiffFile } from "@git-diff-view/react";
import { Box, Button, Code, LoadingOverlay, Text, Accordion, useMantineColorScheme } from "@mantine/core";
import { IconCpu, IconCode } from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";

import { DiffViewWithScrollBar } from "../../components/DiffViewWithScrollBar";
import { WorkbenchPage, WorkbenchPanel } from "../../components/Workbench";

import { patch, newFileContent } from "./data";

import type { MessageData } from "../../worker";

const diffFileWorker = new Worker(new URL("../../worker.ts", import.meta.url), {
  type: "module",
});

const usageCode = `import { DiffFile } from "@git-diff-view/react";
import { DiffViewWithScrollBar } from "./DiffViewWithScrollBar";

// 1. Create a Web Worker for off-main-thread diff parsing
const diffFileWorker = new Worker(
  new URL("./worker.ts", import.meta.url),
  { type: "module" }
);

// 2. Worker message handler type
interface MessageData {
  id: number;
  data?: Record<string, any>;
  bundle?: ReturnType<DiffFile["getBundle"]>;
  error?: string;
}

function WorkerDiffView() {
  const idRef = useRef(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const [diffFile, setDiffFile] = useState<DiffFile>();

  useEffect(() => {
    const cb = (event: MessageEvent<MessageData>) => {
      if (event.data.id === idRef.current) {
        if (event.data.bundle) {
          // Reconstruct DiffFile from the serialized bundle
          const file = DiffFile.createInstance(
            event.data.data || {},
            event.data.bundle
          );
          setDiffFile(file);
        }
        setLoading(false);
      }
    };
    diffFileWorker.addEventListener("message", cb);
    return () => diffFileWorker.removeEventListener("message", cb);
    return () => diffFileWorker.removeEventListener("message", cb);
  }, []);

  const startLoading = () => {
    idRef.current += 1;
    setError(undefined);
    setLoading(true);
    diffFileWorker.postMessage({
      id: idRef.current,
      data: {
        hunks: [patchString],
        newFile: { content: fileContent, fileName: "file.yaml" },
      },
      highlight: true,
    });
  };

  return (
    <div>
      <button onClick={startLoading} disabled={loading}>
        {loading ? "Loading..." : "Load Diff"}
      </button>
      {diffFile && (
        <DiffViewWithScrollBar
          diffFile={diffFile}
          diffViewHighlight
        />
      )}
    </div>
  );
}`;

const workerFileCode = `// worker.ts - runs in a separate thread
import { DiffFile } from "@git-diff-view/core";
import { highlighter } from "@git-diff-view/shiki";

export interface MessageData {
  id: number;
  data?: Record<string, any>;
  bundle?: ReturnType<DiffFile["getBundle"]>;
  error?: string;
}

self.onmessage = async (event) => {
  const { id, data, highlight } = event.data;
  try {
    const diffFile = DiffFile.createInstance(data);

    if (highlight) {
      // Syntax highlighting runs in the worker too
      diffFile.initSyntax(highlighter);
    }

    diffFile.initRaw();
    diffFile.buildSplitDiffLines();
    diffFile.buildUnifiedDiffLines();

    // Send the serializable bundle back to the main thread
    const bundle = diffFile.getBundle();
    self.postMessage({ id, data, bundle } as MessageData);
  } catch (e) {
    self.postMessage({
      id,
      error: (e as Error).message,
    } as MessageData);
  }
};`;

export const WorkerExample = () => {
  const idRef = useRef(0);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();

  const [diffFile, setDiffFile] = useState<DiffFile>();

  const { colorScheme } = useMantineColorScheme();

  useEffect(() => {
    const cb = (event: MessageEvent<MessageData>) => {
      if (event.data.id === idRef.current) {
        if (event.data.bundle) {
          const diffFile = DiffFile.createInstance(event.data.data || {}, event.data.bundle);
          setDiffFile(diffFile);
        } else if (event.data.error) {
          setError(event.data.error);
        }
        setLoading(false);
      }
    };

    diffFileWorker.addEventListener("message", cb);
    return () => diffFileWorker.removeEventListener("message", cb);
  }, []);

  const startLoading = () => {
    idRef.current += 1;
    setError(undefined);
    setLoading(true);
    const data = {
      id: idRef.current,
      data: {
        hunks: [patch],
        newFile: {
          content: newFileContent,
          fileName: "pnpm-lock.yaml",
        },
      },
      highlight: true,
    };
    diffFileWorker.postMessage(data);
  };

  return (
    <WorkbenchPage
      category="Examples"
      title="Web Worker"
      description="Build and highlight a diff off the main thread, then render the serialized result on the page."
    >
      <WorkbenchPanel
        title="Worker preview"
        icon={<IconCpu size={18} aria-hidden="true" />}
        actions={
          <Button loading={loading} onClick={startLoading} size="compact-sm">
            Run worker
          </Button>
        }
      >
        <div className="relative min-h-40" aria-busy={loading}>
          {diffFile ? (
            <div className="max-h-[70vh] overflow-auto">
              <DiffViewWithScrollBar diffFile={diffFile} diffViewHighlight />
            </div>
          ) : (
            <p className="p-5 text-sm text-[var(--ink-soft)]">Run the worker to render the lockfile diff here.</p>
          )}
          {error && (
            <p role="alert" className="border-t border-[var(--line)] p-4 text-sm text-[var(--change-remove)]">
              {error}
            </p>
          )}
          {loading && <LoadingOverlay visible zIndex={1} overlayProps={{ radius: "sm", blur: 2 }} />}
        </div>
      </WorkbenchPanel>
      <WorkbenchPanel title="How it works" icon={<IconCode size={17} aria-hidden="true" />}>
        <Accordion variant="default">
          <Accordion.Item value="usage">
            <Accordion.Control>
              <Text fw={500}>Main Thread Code</Text>
            </Accordion.Control>
            <Accordion.Panel>
              <SandpackProvider
                files={{ "/App.tsx": { code: usageCode, active: true } }}
                theme={colorScheme === "dark" ? "dark" : "light"}
                // eslint-disable-next-line @typescript-eslint/ban-ts-comment
                // @ts-ignore
                style={{ ["--sp-layout-height"]: "auto" }}
              >
                <SandpackLayout className="!rounded-[6px] border-none">
                  <SandpackCodeEditor showLineNumbers readOnly showReadOnly={false} />
                </SandpackLayout>
              </SandpackProvider>
            </Accordion.Panel>
          </Accordion.Item>

          <Accordion.Item value="worker">
            <Accordion.Control>
              <Text fw={500}>Worker File</Text>
            </Accordion.Control>
            <Accordion.Panel>
              <SandpackProvider
                files={{ "/worker.ts": { code: workerFileCode, active: true } }}
                theme={colorScheme === "dark" ? "dark" : "light"}
                // eslint-disable-next-line @typescript-eslint/ban-ts-comment
                // @ts-ignore
                style={{ ["--sp-layout-height"]: "auto" }}
              >
                <SandpackLayout className="!rounded-[6px] border-none">
                  <SandpackCodeEditor showLineNumbers readOnly showReadOnly={false} />
                </SandpackLayout>
              </SandpackProvider>
            </Accordion.Panel>
          </Accordion.Item>

          <Accordion.Item value="features">
            <Accordion.Control>
              <Text fw={500}>Features</Text>
            </Accordion.Control>
            <Accordion.Panel>
              <Box component="ul" className="list-disc pl-6">
                <li>
                  <Text>
                    <strong>Non-blocking:</strong> Diff parsing runs in a separate thread, keeping the UI responsive
                  </Text>
                </li>
                <li>
                  <Text>
                    <strong>Serializable:</strong> Use <Code>DiffFile.getBundle()</Code> to serialize and{" "}
                    <Code>DiffFile.createInstance(data, bundle)</Code> to reconstruct
                  </Text>
                </li>
                <li>
                  <Text>
                    <strong>Syntax highlighting:</strong> Highlighting can also run in the worker before the bundle
                    reaches the UI
                  </Text>
                </li>
                <li>
                  <Text>
                    <strong>Server-side:</strong> Same pattern works with Node.js servers for SSR scenarios
                  </Text>
                </li>
                <li>
                  <Text>
                    <strong>Large diffs:</strong> Move diff preparation off the UI thread for large files
                  </Text>
                </li>
              </Box>
            </Accordion.Panel>
          </Accordion.Item>
        </Accordion>
      </WorkbenchPanel>
    </WorkbenchPage>
  );
};
