import type { Metadata } from "next";
import "./globals.css";
import Enhance from "@/components/enhance";
import { setting } from "@/lib/settings";

export async function generateMetadata(): Promise<Metadata> {
  return { title: await setting("app_title", "KPI") };
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="om">
      <body>
        {children}
        <Enhance />
      </body>
    </html>
  );
}
