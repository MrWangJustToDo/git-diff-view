import {
  ActionIcon,
  AppShell,
  Burger,
  Menu,
  useComputedColorScheme,
  useMantineColorScheme,
  useMantineTheme,
} from "@mantine/core";
import { useDisclosure, useMediaQuery } from "@mantine/hooks";
import {
  IconArrowUpRight,
  IconBook,
  IconBrandGithub,
  IconChevronDown,
  IconCode,
  IconFileDiff,
  IconGitCompare,
  IconMessageCircle,
  IconMoon,
  IconSun,
  IconTerminal2,
} from "@tabler/icons-react";
import { useEffect } from "react";

import { DevTool } from "./components/DevTool";
import { usePreviewTypeWithRouter } from "./hooks/usePreviewType";
import { Example } from "./views/Example";
import { Main } from "./views/Main";
import { MultiSelectView } from "./views/MultiSelect";
import { PlayGroundFileDiff } from "./views/PlayGround/PlayGroundFileDiff";
import { PlayGroundGitDiff } from "./views/PlayGround/PlayGroundGitDiff";
import { WorkerExample } from "./views/Worker";

import "./site-header.css";

const groups = [
  {
    label: "Playground",
    items: [
      { key: "git-playground", label: "Git patch", description: "Render the output of git diff", icon: IconCode },
      {
        key: "file-playground",
        label: "File comparison",
        description: "Compare before and after text",
        icon: IconFileDiff,
      },
    ],
  },
  {
    label: "Examples",
    items: [
      { key: "multiselect", label: "Line comments", description: "Review a range of lines", icon: IconMessageCircle },
      { key: "worker", label: "Web Worker", description: "Build a diff in the background", icon: IconTerminal2 },
      {
        key: "example",
        label: "Framework examples",
        description: "Open the framework comparison",
        icon: IconArrowUpRight,
      },
    ],
  },
] as const;

const repo = "https://github.com/MrWangJustToDo/git-diff-view";

function App() {
  const colorScheme = useComputedColorScheme("light");
  const { toggleColorScheme } = useMantineColorScheme();
  const { breakpoints } = useMantineTheme();
  const desktop = useMediaQuery(`(min-width: ${breakpoints.sm})`);
  const type = usePreviewTypeWithRouter();
  const [opened, { toggle, close }] = useDisclosure();

  useEffect(() => {
    if (desktop) close();
  }, [close, desktop]);

  return (
    <AppShell header={{ height: 60 }} padding={0}>
      <AppShell.Header className="site-header z-50">
        <div className="site-header-inner mx-auto w-full max-w-[1440px] px-5 md:px-10">
          <a href={import.meta.env.BASE_URL} className="site-brand" aria-label="git-diff-view home">
            <span className="site-brand-icon">
              <IconGitCompare size={18} aria-hidden="true" />
            </span>
            <span>git-diff-view</span>
          </a>

          <nav className="site-nav" aria-label="Site navigation">
            <a
              className="site-header-tab"
              href={import.meta.env.BASE_URL}
              aria-current={type === "main" ? "page" : undefined}
            >
              Overview
            </a>
            {groups.map(({ label, items }) => (
              <Menu key={label} position="bottom-start" width={248} offset={0} shadow="sm">
                <Menu.Target>
                  <button
                    type="button"
                    className="site-header-tab"
                    data-current={items.some(({ key }) => type === key) || undefined}
                  >
                    {label} <IconChevronDown size={13} aria-hidden="true" />
                  </button>
                </Menu.Target>
                <Menu.Dropdown className="site-menu">
                  {items.map(({ key, label, description, icon: Icon }) => (
                    <Menu.Item
                      key={key}
                      component="a"
                      href={`?type=${key}`}
                      aria-current={type === key ? "page" : undefined}
                      leftSection={<Icon size={17} aria-hidden="true" />}
                    >
                      <span className="site-menu-label">{label}</span>
                      <span className="site-menu-description">{description}</span>
                    </Menu.Item>
                  ))}
                </Menu.Dropdown>
              </Menu>
            ))}
            <a className="site-header-tab" href={`${import.meta.env.BASE_URL}#get-started`}>
              Get started
            </a>
          </nav>

          <div className="site-header-actions">
            <a
              className="site-source-link"
              href={repo}
              aria-label="View source on GitHub"
              target="_blank"
              rel="noreferrer"
            >
              <IconBrandGithub size={17} aria-hidden="true" />
              <span>GitHub</span>
            </a>
            <ActionIcon variant="subtle" color="gray" size="lg" onClick={toggleColorScheme} aria-label="Toggle theme">
              {colorScheme === "light" ? <IconMoon size={17} /> : <IconSun size={17} />}
            </ActionIcon>
            <Burger
              opened={opened}
              onClick={toggle}
              hiddenFrom="sm"
              size="sm"
              aria-label="Toggle site navigation"
              aria-expanded={opened}
              aria-controls="mobile-navigation"
            />
          </div>
        </div>
        {opened && !desktop && (
          <nav
            id="mobile-navigation"
            className="site-mobile-nav"
            aria-label="Mobile site navigation"
            onKeyDown={(event) => {
              if (event.key === "Escape") close();
            }}
          >
            <a href={import.meta.env.BASE_URL} aria-current={type === "main" ? "page" : undefined} onClick={close}>
              <IconGitCompare size={17} /> Overview
            </a>
            {groups.map(({ label, items }) => (
              <div key={label} className="site-mobile-group">
                <p>{label}</p>
                {items.map(({ key, label, icon: Icon }) => (
                  <a key={key} href={`?type=${key}`} aria-current={type === key ? "page" : undefined} onClick={close}>
                    <Icon size={17} /> {label}
                  </a>
                ))}
              </div>
            ))}
            <a href={`${import.meta.env.BASE_URL}#get-started`} onClick={close}>
              <IconBook size={17} /> Get started
            </a>
          </nav>
        )}
      </AppShell.Header>
      <AppShell.Main>
        {type === "main" && <Main />}
        {type === "example" && <Example />}
        {type === "git-playground" && <PlayGroundGitDiff />}
        {type === "file-playground" && <PlayGroundFileDiff />}
        {type === "worker" && <WorkerExample />}
        {type === "multiselect" && <MultiSelectView />}
        <DevTool defaultHidden />
      </AppShell.Main>
    </AppShell>
  );
}

export default App;
