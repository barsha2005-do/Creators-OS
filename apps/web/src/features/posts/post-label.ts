import type { PostDto } from "@postroom/shared";

export const postLabel = (post: Pick<PostDto, "title" | "body">) => post.title || post.body || "Untitled post";
