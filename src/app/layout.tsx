import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DeceptionGuard — Evidence-Driven Decision Intelligence",
  description:
    "AI-assisted evidence verification and deterministic policy decision engine.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
