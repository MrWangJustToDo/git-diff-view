import { Box, LoadingOverlay, useMantineColorScheme } from "@mantine/core";
import { useEffect, useRef, useState } from "react";

import { WorkbenchPage, WorkbenchPanel } from "../components/Workbench";

const link = "https://mrwangjusttodo.github.io/MrWangJustToDo.io/compare";
// const link = 'http://localhost:3000/compare';

const origin = "https://mrwangjusttodo.github.io";
// const origin = 'http://localhost:3000';

export const Example = () => {
  const ref = useRef<HTMLIFrameElement>(null);

  const { colorScheme } = useMantineColorScheme();

  const [loading, setLoading] = useState(true);

  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    window.addEventListener(
      "message",
      (e) => {
        if (e.origin === origin && e.source === ref.current?.contentWindow && e.data && typeof e.data === "object") {
          if (e.data.message === "hello") {
            setLoading(false);
          }
          if (e.data.message === "update") {
            setUpdating(false);
          }
        }
      },
      { signal: controller.signal }
    );

    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!loading) {
      setUpdating(true);
      const timer = window.setTimeout(() => {
        ref.current?.contentWindow?.postMessage({ from: "container", color: colorScheme }, origin);
      }, 1000);
      return () => window.clearTimeout(timer);
    }
  }, [loading, colorScheme]);

  return (
    <WorkbenchPage
      category="Examples"
      title="Framework examples"
      description="Explore the comparison demo and see the component in another application."
    >
      <WorkbenchPanel
        title="Comparison demo"
        actions={
          <a
            className="text-sm font-semibold text-[var(--accent)] hover:underline"
            href={link}
            target="_blank"
            rel="noreferrer"
          >
            Open in a new tab ↗
          </a>
        }
      >
        <Box pos="relative" aria-busy={loading || updating}>
          <LoadingOverlay visible={loading || updating} zIndex={1} overlayProps={{ radius: "sm", blur: 2 }} />
          <iframe ref={ref} src={link} title="Framework comparison demo" className="workbench-embed" />
        </Box>
      </WorkbenchPanel>
    </WorkbenchPage>
  );
};
