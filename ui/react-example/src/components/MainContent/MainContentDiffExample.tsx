import { generateDiffFile, DiffFile } from "@git-diff-view/file";
import { Button, ButtonGroup, LoadingOverlay, Tooltip } from "@mantine/core";
import { useCallbackRef, useDisclosure } from "@mantine/hooks";
import { IconCode, IconPlayerPlay, IconRefresh, IconBrandReact, IconBrandVue } from "@tabler/icons-react";
import { useState, startTransition, useEffect } from "react";

import { useDiffConfig } from "../../hooks/useDiffConfig";
import { useDiffHighlighter } from "../../hooks/useDiffHighlighter";
import { generateDynamicHunks, parseHunk } from "../../utils/hunk";

import { MainContentDiffExampleCode } from "./MainContentDiffExampleCode";
import { temp1, temp2 } from "./MainContentDiffExampleData";
import { MainContentDiffExampleViewWrapper } from "./MainContentDiffExampleViewWrapper";

import type { DiffViewProps } from "@git-diff-view/react";

const _diffFile = generateDiffFile("temp1.tsx", temp1, "temp2.tsx", temp2, "tsx", "tsx");

export const defaultComment: DiffViewProps<string[]>["extendData"] = {
  oldFile: {
    2: { data: ['console.log("hello world");'] },
  },
  newFile: {},
};

export const getNewDiffFile = () => {
  const isEnableAutoExpandCommentLine = useDiffConfig.getReadonlyState().autoExpandCommentLine;

  const instance = DiffFile.createInstance({
    oldFile: { content: temp1, fileName: "temp1.tsx" },
    newFile: { content: temp2, fileName: "temp2.tsx" },
    hunks: isEnableAutoExpandCommentLine
      ? generateDynamicHunks({
          hunks: parseHunk(_diffFile._diffList[0]),
          comments: defaultComment,
          oldFile: temp1,
          newFile: temp2,
        }).map((i) => i.patchContent)
      : _diffFile._diffList,
  });
  instance.initRaw();
  return instance;
};

export const MainContentDiffExample = ({ onUpdate }: { onUpdate?: (diffFile: DiffFile) => void }) => {
  const [code, { open, close }] = useDisclosure();

  const [platform, setPlatform] = useState<"react" | "vue">("react");

  const [loading, setLoading] = useState(false);

  const refreshFile = useCallbackRef(() => {
    setLoading(true);
    setDiffFile(getNewDiffFile());
    // simulate loading
    setTimeout(() => {
      startTransition(() => setLoading(false));
    }, 800);
  });

  const [diffFile, setDiffFile] = useState(() => getNewDiffFile());

  const highlighter = useDiffHighlighter({ setLoading });

  useEffect(() => {
    if (onUpdate) {
      onUpdate(diffFile);
    }
  }, [diffFile]);

  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-solid border-[var(--line-soft)] px-2 py-1.5">
        <ButtonGroup>
          <Button
            variant={code ? "light" : "default"}
            size="compact-sm"
            aria-pressed={code}
            onClick={open}
            leftSection={<IconCode size={15} />}
          >
            Code
          </Button>
          <Button
            variant={code ? "default" : "light"}
            size="compact-sm"
            aria-pressed={!code}
            onClick={close}
            leftSection={<IconPlayerPlay size={15} />}
          >
            Preview
          </Button>
        </ButtonGroup>
        <div className="ml-auto">
          {!code ? (
            <Tooltip label="Reset preview">
              <Button variant="default" size="compact-sm" onClick={refreshFile} aria-label="Reset preview">
                <IconRefresh size={15} />
              </Button>
            </Tooltip>
          ) : (
            <Button
              variant="default"
              size="compact-sm"
              onClick={() => setPlatform(platform === "react" ? "vue" : "react")}
              leftSection={platform === "react" ? <IconBrandReact size={15} /> : <IconBrandVue size={15} />}
              aria-label={`Showing ${platform} code. Switch to ${platform === "react" ? "Vue" : "React"}`}
            >
              {platform === "react" ? "React" : "Vue"}
            </Button>
          )}
        </div>
      </div>

      <div className="relative min-h-0 flex-1">
        <LoadingOverlay visible={loading} zIndex={1000} overlayProps={{ radius: "sm", blur: 2 }} />
        {code ? (
          <MainContentDiffExampleCode type={platform} />
        ) : (
          <MainContentDiffExampleViewWrapper
            diffFile={diffFile}
            highlighter={highlighter}
            refreshDiffFile={refreshFile}
          />
        )}
      </div>
    </div>
  );
};
