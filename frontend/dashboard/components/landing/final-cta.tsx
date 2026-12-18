import { RiArrowRightLine } from "@remixicon/react";
import { ButtonLink } from "@/components/ui/button";
import { DemoButton } from "./demo-button";

export function FinalCta() {
  return (
    <section className="py-20 sm:py-24">
      <div className="mx-auto max-w-3xl px-4 text-center sm:px-6">
        <h2 className="text-balance text-3xl font-semibold tracking-tight text-white sm:text-4xl">Ready to see your chat differently?</h2>
        <p className="mt-3 text-zinc-400">Export it, drop it in, and you will have answers in seconds.</p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <ButtonLink href="/analyze" size="lg">
            Analyze a chat
            <RiArrowRightLine className="h-5 w-5" aria-hidden="true" />
          </ButtonLink>
          <DemoButton />
        </div>
      </div>
    </section>
  );
}
