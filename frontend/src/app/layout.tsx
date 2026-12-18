import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "AWS Roadmaps",
  description: "Step-by-step roadmaps to every AWS certification",
  appleWebApp: { title: "AWS Roadmaps" },
};

export const viewport: Viewport = {
  viewportFit: "cover", // lets the floating tab bar respect the iPhone home indicator
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: next-themes sets the theme class on <html> before React hydrates.
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <ThemeProvider>
          {children}
          {/* Offset on small screens keeps toasts above the tab bar. */}
          <Toaster mobileOffset={{ bottom: 96 }} />
        </ThemeProvider>
      </body>
    </html>
  );
}
