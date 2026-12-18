import { Hero } from "@/components/landing/hero";
import { Features } from "@/components/landing/features";
import { PrivacyBand } from "@/components/landing/privacy";
import { ExportGuideSection } from "@/components/landing/export-guide";
import { Faq } from "@/components/landing/faq";
import { FinalCta } from "@/components/landing/final-cta";
import { Footer } from "@/components/landing/footer";

export default function Home() {
  return (
    <>
      <main>
        <Hero />
        <Features />
        <PrivacyBand />
        <ExportGuideSection />
        <Faq />
        <FinalCta />
      </main>
      <Footer />
    </>
  );
}
