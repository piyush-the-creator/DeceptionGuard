import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DeceptionGuard — Evidence-Driven Decision Intelligence",
  description:
    "AI-assisted evidence verification and deterministic policy decision engine.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="min-h-dvh antialiased">
      <body className="min-h-dvh flex flex-col font-sans">{children}</body>
    </html>
  );
}
