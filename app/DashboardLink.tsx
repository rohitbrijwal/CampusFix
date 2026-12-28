import type { ReactNode } from "react";

export default function DashboardLink({
  className,
  children,
}: { className?: string; children: ReactNode }) {
  // The local Vinext proxy needs a document navigation to refresh identity.
  // A client-only transition can leave the user on the assistant page.
  // eslint-disable-next-line @next/next/no-html-link-for-pages
  return <a href="/" className={className}>{children}</a>;
}
