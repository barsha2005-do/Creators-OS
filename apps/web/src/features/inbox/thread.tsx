"use client";

import { PLATFORMS, type MessageDto } from "@postroom/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Send } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Avatar } from "@/components/avatar";
import { PlatformBadge } from "@/components/badge";
import { Button } from "@/components/button";
import { QueryBoundary } from "@/components/query-boundary";
import { useToast } from "@/components/toast";
import { api, errorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { keys, useMessages, type InboxSource } from "@/lib/queries";
import { useSession } from "@/lib/use-session";
import { useInbox, type InboxItem } from "./use-inbox";

function MessageList({ messages }: { messages: MessageDto[] }) {
  const list = useRef<HTMLOListElement>(null);
  const lastId = messages.at(-1)?.id;
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [lastId]);

  return (
    <ol
      ref={list}
      tabIndex={0}
      aria-label="Messages"
      className="flex-1 space-y-4 overflow-y-auto p-5 -outline-offset-2"
    >
      {messages.map((message) => (
        <li key={message.id} className={`flex flex-col ${message.mine ? "items-end" : "items-start"}`}>
          <span className="sr-only">{message.mine ? "You" : "Them"}:</span>
          <p
            className={`max-w-[85%] rounded-xl px-4 py-2.5 text-sm wrap-anywhere whitespace-pre-wrap ${message.mine ? "bg-primary text-on-primary" : "bg-sunken"}`}
          >
            {message.body}
          </p>
          <time dateTime={message.createdAt} className="text-muted mt-1 text-xs">
            {formatDateTime(message.createdAt)}
          </time>
        </li>
      ))}
    </ol>
  );
}

function ReplyForm({ source, id }: { source: InboxSource; id: string }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [body, setBody] = useState("");
  const send = useMutation({
    mutationFn: () => api(`/${source}/${id}/messages`, "POST", { body }),
    onSuccess: async () => {
      setBody("");
      await queryClient.invalidateQueries({ queryKey: keys[source] });
    },
    onError: (error) => toast(errorMessage(error), "error"),
  });

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (body.trim() && !send.isPending) send.mutate();
  }

  return (
    <form onSubmit={handleSubmit} className="border-line flex items-end gap-2 border-t p-4">
      <textarea
        aria-label="Write a message"
        placeholder="Write a message"
        rows={2}
        maxLength={4000}
        className="input resize-none"
        value={body}
        onChange={(event) => setBody(event.target.value)}
        onKeyDown={(event) => {
          // Enter also confirms text in some keyboards, which must not send.
          if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) handleSubmit(event);
        }}
      />
      <Button type="submit" disabled={!body.trim() || send.isPending}>
        <Send aria-hidden className="size-4" />
        Send
      </Button>
    </form>
  );
}

/** Why this person cannot answer here, if they cannot. */
function useReplyBlock(item: InboxItem | undefined, source: InboxSource): string | null {
  const { canEdit, publishingMode } = useSession();
  if (source === "conversations") return null;
  if (!canEdit) return "Only editors can answer the audience.";
  if (publishingMode === "live") {
    const name = item?.platform ? PLATFORMS[item.platform].name : "the platform";
    return `Postroom cannot send replies to ${name} yet. Answer in its own app.`;
  }
  return null;
}

export function Thread({ source, id }: { source: InboxSource; id: string }) {
  const queryClient = useQueryClient();
  const { canEdit } = useSession();
  const messages = useMessages(source, id);
  const item = useInbox().items.find((entry) => entry.id === id);
  const contact = item?.contact;
  const replyBlock = useReplyBlock(item, source);

  const lastReceivedId = messages.data?.findLast((message) => !message.mine)?.id;
  const { mutate: markRead } = useMutation({
    mutationFn: () => api(`/${source}/${id}/read`, "POST"),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: [...keys[source], "list"] }),
        queryClient.invalidateQueries({ queryKey: keys.notifications }),
      ]),
  });
  useEffect(() => {
    if (lastReceivedId && (source === "conversations" || canEdit)) markRead();
  }, [lastReceivedId, markRead, source, canEdit]);

  return (
    <section
      aria-label={contact ? `Conversation with ${contact.name}` : "Conversation"}
      className="bg-surface shadow-card flex h-[calc(100dvh-9rem)] min-h-96 flex-col rounded-xl lg:h-[38rem]"
    >
      <header className="border-line flex min-h-16 items-center gap-3 border-b px-4">
        <Link
          href="/inbox"
          aria-label="Back to inbox"
          className="hover:bg-sunken grid size-10 place-items-center rounded-lg lg:hidden"
        >
          <ArrowLeft aria-hidden className="size-5" />
        </Link>
        {contact && (
          <>
            <Avatar name={contact.name} />
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-base leading-tight">{contact.name}</h2>
              <p className="text-muted truncate text-sm">@{contact.handle}</p>
            </div>
            {item?.platform && <PlatformBadge platform={item.platform} />}
          </>
        )}
      </header>
      <QueryBoundary query={messages}>{(items) => <MessageList messages={items} />}</QueryBoundary>
      {messages.data &&
        (replyBlock ? (
          <p className="border-line text-muted border-t p-4 text-center text-sm">{replyBlock}</p>
        ) : (
          <ReplyForm source={source} id={id} />
        ))}
    </section>
  );
}
