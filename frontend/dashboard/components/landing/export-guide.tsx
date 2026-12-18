"use client";
import { Tab } from "@headlessui/react";
import { RiAppleFill, RiAndroidFill } from "@remixicon/react";
import { cn } from "@/utils/cn";

const guides = [
  {
    key: "ios",
    label: "iPhone",
    icon: RiAppleFill,
    steps: [
      "Open WhatsApp and go to the chat you want to analyze.",
      "Tap the contact or group name at the top of the chat.",
      "Scroll down and tap Export Chat.",
      "Choose Without Media. It is faster and ChatSight only needs the text.",
      "Save the .zip to Files, or AirDrop or email it to yourself, then drop it here.",
    ],
  },
  {
    key: "android",
    label: "Android",
    icon: RiAndroidFill,
    steps: [
      "Open WhatsApp and go to the chat you want to analyze.",
      "Tap ⋮ (More options) in the top-right corner.",
      "Tap More, then Export chat.",
      "Choose Without media.",
      "Save the file to Drive or Files, or email it to yourself, then upload the .txt or .zip here.",
    ],
  },
];

export function ExportGuide({ compact = false }: { compact?: boolean }) {
  return (
    <Tab.Group>
      <Tab.List className="inline-flex rounded-xl border border-white/[0.08] bg-white/[0.03] p-1" aria-label="Phone type">
        {guides.map(({ key, label, icon: Icon }) => (
          <Tab
            key={key}
            className={({ selected }) =>
              cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors",
                selected ? "bg-white/[0.1] text-white" : "text-zinc-400 hover:text-zinc-200",
              )
            }
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            {label}
          </Tab>
        ))}
      </Tab.List>
      <Tab.Panels className="mt-5">
        {guides.map(({ key, steps }) => (
          <Tab.Panel key={key} className="rounded-xl">
            <ol className={cn("grid gap-3", !compact && "sm:grid-cols-2 lg:grid-cols-5")}>
              {steps.map((s, i) => (
                <li key={i} className={cn("flex gap-3", !compact && "lg:flex-col lg:gap-2.5")}>
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-violet-500/15 text-xs font-semibold text-violet-200 ring-1 ring-inset ring-violet-400/25">
                    {i + 1}
                  </span>
                  <span className="text-sm leading-relaxed text-zinc-300">{s}</span>
                </li>
              ))}
            </ol>
          </Tab.Panel>
        ))}
      </Tab.Panels>
    </Tab.Group>
  );
}

export function ExportGuideSection() {
  return (
    <section id="export" aria-labelledby="export-title" className="scroll-mt-20 border-t border-white/[0.06] py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <p className="eyebrow">Step one</p>
        <h2 id="export-title" className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
          How to export your chat
        </h2>
        <p className="mt-3 max-w-2xl text-zinc-400">Takes about 20 seconds. WhatsApp creates a text file (or a .zip containing it).</p>
        <div className="card card-pad mt-8 sm:p-7">
          <ExportGuide />
        </div>
      </div>
    </section>
  );
}
