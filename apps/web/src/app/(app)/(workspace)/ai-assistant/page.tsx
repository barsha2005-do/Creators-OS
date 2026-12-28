import type { Metadata } from "next";
import { AiAssistant } from "@/features/ai/ai-assistant";

export const metadata: Metadata = { title: "AI assistant" };

export default function Page() {
  return <AiAssistant />;
}
