import { SandpackCodeEditor, SandpackLayout, SandpackProvider } from "@codesandbox/sandpack-react";
import { generateDiffFile } from "@git-diff-view/file";
import { Box, Text, Code, useMantineColorScheme, Accordion } from "@mantine/core";
import { IconSelect, IconCode } from "@tabler/icons-react";
import { useMemo } from "react";

import { DiffViewWithMultiSelect } from "../../components/DiffViewWithMultiSelect";
import { temp1, temp2 } from "../../components/MainContent/MainContentDiffExampleData";
import { WorkbenchPage, WorkbenchPanel } from "../../components/Workbench";

const _diffFile = generateDiffFile("temp1.tsx", temp1, "temp2.tsx", temp2, "tsx", "tsx");

const usageCode = `import { DiffViewWithMultiSelect, SplitSide } from "@git-diff-view/react";
import { useRef, useState, useCallback } from "react";

function MyDiffView({ diffFile }) {
  const diffViewRef = useRef(null);
  // extendData uses standard DiffView format: { oldFile: { [lineNumber]: { data } }, newFile: ... }
  // Store line range info in the data itself
  const [comments, setComments] = useState({ oldFile: {}, newFile: {} });

  const handleAddWidgetClick = useCallback(({ lineNumber, fromLineNumber, side }) => {
    // lineNumber: end line of selection
    // fromLineNumber: start line of selection (same as lineNumber for single line)
    // side: SplitSide.old or SplitSide.new
    console.log("Add comment:", { lineNumber, fromLineNumber, side });

    // Example: save a comment with range info
    const sideKey = side === SplitSide.old ? "oldFile" : "newFile";
    setComments((prev) => ({
      ...prev,
      [sideKey]: {
        ...prev[sideKey],
        [lineNumber]: {
          data: [
            ...(prev[sideKey]?.[lineNumber]?.data || []),
            { text: "My comment", fromLine: fromLineNumber, toLine: lineNumber },
          ],
        },
      },
    }));
  }, []);

  const renderWidgetLine = useCallback(({ lineNumber, fromLineNumber, side, diffFile, onClose }) => {
    // fromLineNumber: start of multi-line selection, lineNumber: end of selection
    return (
      <div>
        {fromLineNumber !== lineNumber && <span>Lines {fromLineNumber}-{lineNumber}</span>}
        <textarea placeholder="Add a comment..." />
        <button onClick={onClose}>Cancel</button>
        <button>Submit</button>
      </div>
    );
  }, []);

  const renderExtendLine = useCallback(({ data, lineNumber, side, diffFile, onUpdate }) => {
    // Standard DiffView renderExtendLine signature
    // data is whatever you stored in extendData[side][lineNumber].data
    if (!data || !data.length) return null;
    return (
      <div>
        {data.map((comment, i) => (
          <div key={i}>
            <span>Lines {comment.fromLine}-{comment.toLine}</span>
            <p>{comment.text}</p>
          </div>
        ))}
      </div>
    );
  }, []);

  return (
    <DiffViewWithMultiSelect
      ref={diffViewRef}
      diffFile={diffFile}
      enableMultiSelect={true}
      diffViewAddWidget={true}
      extendData={comments}
      onAddWidgetClick={handleAddWidgetClick}
      renderWidgetLine={renderWidgetLine}
      renderExtendLine={renderExtendLine}
    />
  );
}`;

export const MultiSelectView = () => {
  const { colorScheme } = useMantineColorScheme();

  const diffFile = useMemo(() => {
    const instance = _diffFile;
    instance.initRaw();
    instance.buildSplitDiffLines();
    instance.buildUnifiedDiffLines();
    return instance;
  }, []);

  return (
    <WorkbenchPage
      category="Examples"
      title="Line comments"
      description="Select a range of line numbers and attach a comment to the change."
    >
      <WorkbenchPanel title="Files changed" icon={<IconSelect size={18} aria-hidden="true" />}>
        <p className="border-b border-[var(--line-soft)] px-4 py-2 text-sm text-[var(--ink-soft)]">
          Drag across the line numbers, then use the plus button to write a review note.
        </p>
        <DiffViewWithMultiSelect diffFile={diffFile} height={600} />
      </WorkbenchPanel>
      <WorkbenchPanel title="How it works" icon={<IconCode size={17} aria-hidden="true" />}>
        <Accordion variant="default">
          <Accordion.Item value="usage">
            <Accordion.Control>
              <Text fw={500}>How to Use</Text>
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

          <Accordion.Item value="features">
            <Accordion.Control>
              <Text fw={500}>Features</Text>
            </Accordion.Control>
            <Accordion.Panel>
              <Box component="ul" className="list-disc pl-6">
                <li>
                  <Text>
                    <strong>Built-in component:</strong> Use <Code>DiffViewWithMultiSelect</Code> for easy integration
                  </Text>
                </li>
                <li>
                  <Text>
                    <strong>Multi-line selection:</strong> Click and drag on line numbers to select a range
                  </Text>
                </li>
                <li>
                  <Text>
                    <strong>Visual feedback:</strong> Selected lines are highlighted with a yellow overlay
                  </Text>
                </li>
                <li>
                  <Text>
                    <strong>Inline widget:</strong> AddWidget button appears on selected lines for adding comments
                  </Text>
                </li>
                <li>
                  <Text>
                    <strong>Standard extendData:</strong> Uses the same <Code>extendData</Code> format as{" "}
                    <Code>DiffView</Code> — store line range info in your data
                  </Text>
                </li>
                <li>
                  <Text>
                    <strong>Split & Unified mode:</strong> Works with both diff view modes
                  </Text>
                </li>
                <li>
                  <Text>
                    <strong>Multi-framework:</strong> Available for React, Vue, Solid, and Svelte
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
