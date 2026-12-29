import type { ReactNode } from "react";

import "./workbench.css";

export const WorkbenchPage = ({
  category,
  title,
  description,
  children,
}: {
  category: string;
  title: string;
  description: ReactNode;
  children: ReactNode;
}) => (
  <div className="workbench-page mx-auto w-full max-w-[1440px] px-5 md:px-10">
    <header className="workbench-page-header">
      <span>{category}</span>
      <h1>{title}</h1>
      <p>{description}</p>
    </header>
    <div className="workbench-flow">{children}</div>
  </div>
);

export const WorkbenchPanel = ({
  title,
  icon,
  actions,
  id,
  children,
}: {
  title: string;
  icon?: ReactNode;
  actions?: ReactNode;
  id?: string;
  children: ReactNode;
}) => (
  <section id={id} className="workbench-panel lp-anchor" aria-label={title}>
    <header className="workbench-panel-header">
      <h2>
        {icon}
        {title}
      </h2>
      {actions}
    </header>
    {children}
  </section>
);
