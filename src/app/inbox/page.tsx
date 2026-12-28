"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

const conversations = [
  { id: 1, name: "Alex Rivera", platform: "Instagram", lastMessage: "Hey, loved your latest post!", time: "2m", unread: true },
  { id: 2, name: "Sarah Chen", platform: "LinkedIn", lastMessage: "Would you be interested in a collab?", time: "1h", unread: true },
  { id: 3, name: "Mike Johnson", platform: "X", lastMessage: "Great thread! Can you share more?", time: "3h", unread: false },
  { id: 4, name: "Emma Wilson", platform: "Facebook", lastMessage: "Thanks for the shoutout!", time: "5h", unread: false },
  { id: 5, name: "David Park", platform: "YouTube", lastMessage: "When's the next video coming?", time: "1d", unread: false },
];

const messages = [
  { id: 1, sender: "Alex Rivera", content: "Hey! I saw your latest reel about content creation workflows. It was amazing!", time: "2:30 PM", isMe: false },
  { id: 2, sender: "You", content: "Thank you so much! Glad you found it useful. Took me a while to put together.", time: "2:32 PM", isMe: true },
  { id: 3, sender: "Alex Rivera", content: "Would you be open to doing a collaboration? I think our audiences would love it.", time: "2:35 PM", isMe: false },
  { id: 4, sender: "You", content: "Absolutely! Let's set up a call to discuss the details.", time: "2:38 PM", isMe: true },
  { id: 5, sender: "Alex Rivera", content: "Hey, loved your latest post!", time: "3:01 PM", isMe: false },
];

const UnifiedInbox = () => {
  const [activeConvo, setActiveConvo] = useState(1);

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div>
        <h1>Unified Inbox</h1>
        <p className="text-muted-foreground text-sm mt-1">All messages in one place</p>
      </div>

      <Tabs defaultValue="all">
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="instagram">Instagram</TabsTrigger>
          <TabsTrigger value="linkedin">LinkedIn</TabsTrigger>
          <TabsTrigger value="x">X</TabsTrigger>
          <TabsTrigger value="youtube">YouTube</TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-0 card-elevated !p-0 overflow-hidden min-h-[500px]">
        <div className="border-r overflow-auto">
          {conversations.map((c) => (
            <button
              key={c.id}
              onClick={() => setActiveConvo(c.id)}
              className={`w-full text-left p-4 flex items-center gap-3 transition-colors ${
                activeConvo === c.id ? "bg-secondary" : "hover:bg-secondary/50"
              }`}
            >
              <Avatar className="h-9 w-9 shrink-0">
                <AvatarFallback className="text-xs bg-primary text-primary-foreground">
                  {c.name.split(" ").map((n) => n[0]).join("")}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium truncate">{c.name}</span>
                  <span className="text-xs text-muted-foreground">{c.time}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-muted-foreground">{c.platform}</span>
                  <span className="text-xs text-muted-foreground truncate">· {c.lastMessage}</span>
                </div>
              </div>
              {c.unread && <span className="h-2 w-2 rounded-full bg-primary shrink-0" />}
            </button>
          ))}
        </div>

        <div className="lg:col-span-2 flex flex-col">
          <div className="flex-1 p-4 space-y-4 overflow-auto">
            {messages.map((m) => (
              <div key={m.id} className={`flex ${m.isMe ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[70%] rounded-xl px-4 py-2.5 ${
                  m.isMe ? "bg-primary text-primary-foreground" : "bg-secondary"
                }`}>
                  <p className="text-sm">{m.content}</p>
                  <p className={`text-xs mt-1 ${m.isMe ? "text-primary-foreground/70" : "text-muted-foreground"}`}>{m.time}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="border-t p-4 flex gap-2">
            <Input placeholder="Type a message..." className="flex-1" />
            <Button size="icon"><Send className="h-4 w-4" /></Button>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default UnifiedInbox;
