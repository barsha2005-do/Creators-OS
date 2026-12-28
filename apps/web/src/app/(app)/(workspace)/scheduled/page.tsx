import type { Metadata } from "next";
import { ScheduledPosts } from "@/features/posts/scheduled-posts";

export const metadata: Metadata = { title: "Scheduled posts" };

export default function Page() {
  return <ScheduledPosts />;
}
