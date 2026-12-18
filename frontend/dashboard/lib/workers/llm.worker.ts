/**
 * Hosts the WebLLM engine off the main thread; the page talks to it through
 * CreateWebWorkerMLCEngine in lib/llm-client.ts.
 */
import { WebWorkerMLCEngineHandler } from "@mlc-ai/web-llm";

const handler = new WebWorkerMLCEngineHandler();
const ctx = self as unknown as { onmessage: ((ev: MessageEvent) => void) | null };
ctx.onmessage = (ev: MessageEvent) => handler.onmessage(ev);

export {};
