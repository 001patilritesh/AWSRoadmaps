import type { ReactNode } from "react";

type PageHeaderProps = {
  title: string;
  description?: ReactNode;
  /** Next to the title; below it on phones. */
  action?: ReactNode;
};

/** The title block at the top of every signed-in page. */
export function PageHeader({ title, description, action }: PageHeaderProps) {
  return (
    <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-3xl font-bold tracking-tight text-balance md:text-4xl">{title}</h1>
        {description && (
          <p className="mt-1.5 text-base text-pretty text-muted-foreground">{description}</p>
        )}
      </div>
      {action}
    </header>
  );
}
