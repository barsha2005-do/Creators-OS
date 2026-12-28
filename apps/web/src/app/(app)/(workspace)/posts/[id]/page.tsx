import type { Metadata } from "next";
import { PostPage } from "@/features/posts/post-page";

export const metadata: Metadata = { title: "Post" };

export default async function Page({ params }: PageProps<"/posts/[id]">) {
  const { id } = await params;
  return <PostPage id={id} />;
}
