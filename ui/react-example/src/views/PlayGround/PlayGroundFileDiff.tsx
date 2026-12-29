import { generateDiffFile } from "@git-diff-view/file";
import {
  getEnableFastDiffTemplate,
  setEnableFastDiffTemplate,
  DiffView,
  getMaxLengthToIgnoreLineDiff,
  changeMaxLengthToIgnoreLineDiff,
} from "@git-diff-view/react";
import {
  useMantineColorScheme,
  Button,
  NumberInput,
  Tooltip,
  Collapse,
  Box,
  Text,
  Group,
  Stack,
  TextInput,
  Grid,
} from "@mantine/core";
import { useCallbackRef } from "@mantine/hooks";
import { IconFileDiff, IconSettings } from "@tabler/icons-react";
import { debounce } from "lodash";
import { useState, useCallback, useEffect } from "react";

import { CodeEditor } from "../../components/CodeEditor";
import { WorkbenchPage, WorkbenchPanel } from "../../components/Workbench";

import type { DiffFile } from "@git-diff-view/react";

const defaultFile1 =
  'import { createLowlight, all } from "lowlight";\n\nimport { processAST, type SyntaxLine } from "./processAST";\n\nconst lowlight = createLowlight(all);\n\n// !SEE https://github.com/highlightjs/highlightjs-vue\n\nlowlight.register("vue", function hljsDefineVue(hljs) {\n  return {\n    subLanguage: "xml",\n    contains: [\n      hljs.COMMENT("<!--", "-->", {\n        relevance: 10,\n      }),\n      {\n        begin: /^(\\s*)(<script>)/gm,\n        end: /^(\\s*)(<\\/script>)/gm,\n        subLanguage: "javascript",\n        excludeBegin: true,\n        excludeEnd: true,\n      },\n      {\n        begin: /^(?:\\s*)(?:<script\\s+lang=(["\'])ts\\1>)/gm,\n        end: /^(\\s*)(<\\/script>)/gm,\n        subLanguage: "typescript",\n        excludeBegin: true,\n        excludeEnd: true,\n      },\n      {\n        begin: /^(\\s*)(<style(\\s+scoped)?>)/gm,\n        end: /^(\\s*)(<\\/style>)/gm,\n        subLanguage: "css",\n        excludeBegin: true,\n        excludeEnd: true,\n      },\n      {\n        begin: /^(?:\\s*)(?:<style(?:\\s+scoped)?\\s+lang=(["\'])(?:s[ca]ss)\\1(?:\\s+scoped)?>)/gm,\n        end: /^(\\s*)(<\\/style>)/gm,\n        subLanguage: "scss",\n        excludeBegin: true,\n        excludeEnd: true,\n      },\n      {\n        begin: /^(?:\\s*)(?:<style(?:\\s+scoped)?\\s+lang=(["\'])stylus\\1(?:\\s+scoped)?>)/gm,\n        end: /^(\\s*)(<\\/style>)/gm,\n        subLanguage: "stylus",\n        excludeBegin: true,\n        excludeEnd: true,\n      },\n    ],\n  };\n});\n\nexport type DiffAST = ReturnType<typeof lowlight.highlight>;\n\nexport type DiffHighlighter = {\n  name: string;\n  maxLineToIgnoreSyntax: number;\n  setMaxLineToIgnoreSyntax: (v: number) => void;\n  ignoreSyntaxHighlightList: (string | RegExp)[];\n  setIgnoreSyntaxHighlightList: (v: (string | RegExp)[]) => void;\n  getAST: (raw: string, fileName?: string, lang?: string) => DiffAST;\n  processAST: (ast: DiffAST) => { syntaxFileObject: Record<number, SyntaxLine>; syntaxFileLineNumber: number };\n  hasRegisteredCurrentLang: (lang: string) => boolean;\n  getHighlighterEngine: () => ReturnType<typeof createLowlight> | null;\n};';

const defaultFile2 =
  'import { getHighlighter } from "shiki";\n\nimport { processAST, type SyntaxLine } from "./processAST";\n\nimport type { codeToHast } from "shiki";\n\nexport type DiffAST = DePromise<ReturnType<typeof codeToHast>>;\n\nexport type DiffHighlighter = {\n  name: string;\n  maxLineToIgnoreSyntax: number;\n  setMaxLineToIgnoreSyntax: (v: number) => void;\n  ignoreSyntaxHighlightList: (string | RegExp)[];\n  setIgnoreSyntaxHighlightList: (v: (string | RegExp)[]) => void;\n  getAST: (raw: string, fileName?: string, lang?: string) => DiffAST;\n  processAST: (ast: DiffAST) => { syntaxFileObject: Record<number, SyntaxLine>; syntaxFileLineNumber: number };\n  hasRegisteredCurrentLang: (lang: string) => boolean;\n  getHighlighterEngine: () => DePromise<ReturnType<typeof getHighlighter>> | null;\n};\n\nlet internal: DePromise<ReturnType<typeof getHighlighter>> | null = null;\n\nconst getDefaultHighlighter = async () =>\n  await getHighlighter({\n    themes: ["github-light", "github-dark"],\n    langs: [\n      "cpp",\n      "java",\n      "javascript",\n      "css",\n      "c#",\n      "c",\n      "c++",\n      "vue",\n      "vue-html",\n      "astro",\n      "bash",\n      "make",\n      "markdown",\n      "makefile",\n      "bat",\n      "cmake",\n      "cmd",\n      "csv",\n      "docker",\n      "dockerfile",\n      "go",\n      "python",\n      "html",\n      "jsx",\n      "tsx",\n      "typescript",\n      "sql",\n      "xml",\n      "sass",\n      "ssh-config",\n      "kotlin",\n      "json",\n      "swift",\n      "txt",\n      "diff",\n    ],\n  });\n\nconst instance = { name: "shiki" };\n\nlet _maxLineToIgnoreSyntax = 2000;\n\nconst _ignoreSyntaxHighlightList: (string | RegExp)[] = [];\n\nObject.defineProperty(instance, "maxLineToIgnoreSyntax", {\n  get: () => _maxLineToIgnoreSyntax,\n});\n\nObject.defineProperty(instance, "setMaxLineToIgnoreSyntax", {\n  value: (v: number) => {\n    _maxLineToIgnoreSyntax = v;\n  },\n});';

export const PlayGroundFileDiff = () => {
  const [lang1, setLang1] = useState("ts");

  const [lang2, setLang2] = useState("ts");

  const [ignoreWhiteSpace, setIgnoreWhiteSpace] = useState(false);

  const [rangeDiffInstance, setRangeDiffInstance] = useState<DiffFile>();

  const [rangeMode, setRangeMode] = useState(false);

  const [start, setStart] = useState(0);

  const [end, setEnd] = useState(0);

  const [fastDiffTemplate, setFastDiffTemplate] = useState(getEnableFastDiffTemplate());

  const [file1, setFile1] = useState(defaultFile1);

  const [file2, setFile2] = useState(defaultFile2);

  const [showConfig, setShowConfig] = useState(false);

  const { colorScheme } = useMantineColorScheme();

  const [diffInstance, setDiffInstance] = useState<DiffFile>();

  const setDiffInstanceCb = useCallback(
    debounce((lang1: string, lang2: string, file1: string, file2: string, ignoreWhiteSpace: boolean) => {
      setRangeMode(false);
      setStart(0);
      setEnd(0);
      setRangeDiffInstance(undefined);
      if (!file1 && !file2) {
        setDiffInstance(undefined);
        return;
      }
      const data = generateDiffFile(`foo.${lang1}`, file1, `foo.${lang2}`, file2, lang1, lang2, {
        ignoreWhitespace: ignoreWhiteSpace,
      });
      try {
        data?.init();
        data?.buildSplitDiffLines();
        setDiffInstance(data);
      } catch (e) {
        alert((e as Error).message);
      }
    }, 1000),
    []
  );

  const reloadDiffInstance = useCallbackRef(() => {
    setDiffInstanceCb(lang1, lang2, file1, file2, ignoreWhiteSpace);
  });

  useEffect(() => {
    setDiffInstanceCb(lang1, lang2, file1, file2, ignoreWhiteSpace);
  }, [file1, file2, lang1, lang2, ignoreWhiteSpace]);

  useEffect(() => {
    setEnableFastDiffTemplate(fastDiffTemplate);
    reloadDiffInstance();
  }, [fastDiffTemplate]);

  useEffect(() => {
    if (diffInstance && start && end) {
      setRangeDiffInstance(diffInstance.generateInstanceFromLineNumberRange(start, end));
    }
  }, [diffInstance, start, end]);

  const finalDiffInstance = rangeMode ? rangeDiffInstance : diffInstance;

  return (
    <WorkbenchPage
      category="Playground"
      title="File comparison"
      description="Paste two versions of a file to generate a highlighted diff. The preview updates after you stop typing."
    >
      <WorkbenchPanel
        title="Diff settings"
        icon={<IconSettings size={17} aria-hidden="true" />}
        actions={
          <div className="flex items-center gap-3">
            <a className="text-sm font-semibold text-[var(--accent)] hover:underline" href="#diff-preview">
              Jump to preview
            </a>
            <Button
              variant="default"
              size="compact-sm"
              onClick={() => setShowConfig(!showConfig)}
              aria-expanded={showConfig}
            >
              {showConfig ? "Hide options" : "Show options"}
            </Button>
          </div>
        }
      >
        <Collapse in={showConfig}>
          <Stack gap="md" p="md">
            <Group gap="sm">
              <Tooltip label="Ignore whitespace differences">
                <Button
                  variant="light"
                  size="compact-sm"
                  color={ignoreWhiteSpace ? "blue" : "gray"}
                  onClick={() => setIgnoreWhiteSpace(!ignoreWhiteSpace)}
                >
                  {ignoreWhiteSpace ? "Whitespace: Ignore" : "Whitespace: Compare"}
                </Button>
              </Tooltip>
              <Tooltip label="Fast Diff Template (better line diff)">
                <Button
                  variant="light"
                  size="compact-sm"
                  color={fastDiffTemplate ? "blue" : "gray"}
                  onClick={() => setFastDiffTemplate(!fastDiffTemplate)}
                >
                  {fastDiffTemplate ? "Fast Diff: ON" : "Fast Diff: OFF"}
                </Button>
              </Tooltip>
              <Tooltip label="Show only a portion of the diff">
                <Button
                  variant="light"
                  size="compact-sm"
                  color={rangeMode ? "blue" : "gray"}
                  onClick={() => setRangeMode(!rangeMode)}
                >
                  {rangeMode ? "Range: ON" : "Range: OFF"}
                </Button>
              </Tooltip>
              <Tooltip label="Ignore line diff when line length over this value">
                <NumberInput
                  size="xs"
                  value={getMaxLengthToIgnoreLineDiff()}
                  min={100}
                  max={6000}
                  w={120}
                  onChange={(n) => {
                    changeMaxLengthToIgnoreLineDiff(Number(n));
                    reloadDiffInstance();
                  }}
                />
              </Tooltip>
            </Group>

            <Collapse in={rangeMode}>
              <Group gap="sm">
                <NumberInput
                  size="xs"
                  value={start}
                  min={0}
                  label="Range Start"
                  max={diffInstance?.splitLineLength}
                  onChange={(n) => setStart(Number(n))}
                />
                <NumberInput
                  size="xs"
                  value={end}
                  min={0}
                  label="Range End"
                  max={diffInstance?.splitLineLength}
                  onChange={(n) => setEnd(Number(n))}
                />
              </Group>
            </Collapse>
          </Stack>
        </Collapse>
      </WorkbenchPanel>

      {/* Editor Panels */}
      <Grid gutter="md">
        <Grid.Col span={{ base: 12, md: 6 }}>
          <Box className="workbench-surface h-full p-4">
            <Group justify="space-between" mb="sm">
              <Text fw={500}>Before</Text>
              <TextInput
                size="xs"
                placeholder="Language"
                aria-label="Before file language"
                value={lang1}
                onChange={(e) => setLang1(e.target.value)}
                w={80}
              />
            </Group>
            <CodeEditor code={file1} onChange={setFile1} lang={lang1} minHeight="200px" />
          </Box>
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 6 }}>
          <Box className="workbench-surface h-full p-4">
            <Group justify="space-between" mb="sm">
              <Text fw={500}>After</Text>
              <TextInput
                size="xs"
                placeholder="Language"
                aria-label="After file language"
                value={lang2}
                onChange={(e) => setLang2(e.target.value)}
                w={80}
              />
            </Group>
            <CodeEditor code={file2} onChange={setFile2} lang={lang2} minHeight="200px" />
          </Box>
        </Grid.Col>
      </Grid>

      <WorkbenchPanel id="diff-preview" title="Diff preview" icon={<IconFileDiff size={18} aria-hidden="true" />}>
        {finalDiffInstance ? (
          <Box className="overflow-auto">
            <DiffView<string>
              diffFile={finalDiffInstance}
              diffViewFontSize={13}
              diffViewTheme={colorScheme === "dark" ? "dark" : "light"}
              diffViewHighlight={true}
              diffViewWrap
            />
          </Box>
        ) : (
          <Box p="xl" className="text-center">
            <Text c="dimmed" size="lg">
              No diff to preview. Provide file contents above.
            </Text>
          </Box>
        )}
      </WorkbenchPanel>
    </WorkbenchPage>
  );
};
