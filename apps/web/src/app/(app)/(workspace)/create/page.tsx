import type { Metadata } from "next";
import { CreatePost } from "@/features/posts/create-post";

export const metadata: Metadata = { title: "Create post" };

export default function Page() {
  return <CreatePost />;
}
