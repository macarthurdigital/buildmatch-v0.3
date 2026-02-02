import type { Metadata } from "next";
import { Navbar } from "./_components/layout/Navbar";
import { Footer } from "./_components/layout/Footer";
export const metadata: Metadata = {
  title: "buildmatch",
  description: "buildmatch",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <>
      <Navbar />
    <main>
      {children}
    </main>
    <Footer/>
    </>
  );
}
