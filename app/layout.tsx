import type { Metadata } from "next";
import "./globals.css";
import "./bot/chat.css";

export const metadata: Metadata = {
  title: "CampusFix | Report and track repairs",
  description:
    "Report problems on campus and nearby public streets, follow repairs and update your team.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
