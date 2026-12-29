import { IconCode, IconFileDiff, IconMessageCircle } from "@tabler/icons-react";

export const formatNumber = (num: number): string => {
  if (num >= 1000000) return (num / 1000000).toFixed(1) + "M";
  if (num >= 1000) return (num / 1000).toFixed(1) + "K";
  return num.toString();
};

export const frameWorkNames = ["React", "Vue", "Solid", "Svelte", "Lynx", "Ink"];

export const demoCards = [
  {
    key: "git-playground",
    icon: IconCode,
    title: "Render a Git patch",
    description: "Paste the output of git diff to see how your own patch renders.",
  },
  {
    key: "file-playground",
    icon: IconFileDiff,
    title: "Compare two files",
    description: "Paste the before and after versions. No Git repository needed.",
  },
  {
    key: "multiselect",
    icon: IconMessageCircle,
    title: "Review a range of lines",
    description: "Select a range in the gutter and attach a review comment.",
  },
];
