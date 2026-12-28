"use client";

import { motion } from "framer-motion";
import { Pencil, Trash2, CalendarClock } from "lucide-react";
import { Button } from "@/components/ui/button";

const posts = [
  { id: 1, title: "Product launch announcement", platform: "Instagram", date: "Mar 12, 2026", time: "3:00 PM", preview: "Excited to announce our new product line! Stay tuned for more details..." },
  { id: 2, title: "Behind the scenes video", platform: "YouTube", date: "Mar 13, 2026", time: "10:00 AM", preview: "Take a look at how we build our content workflow from scratch..." },
  { id: 3, title: "Industry insights thread", platform: "X", date: "Mar 13, 2026", time: "2:00 PM", preview: "Here are 10 things I learned about content creation this year..." },
  { id: 4, title: "Team culture post", platform: "LinkedIn", date: "Mar 14, 2026", time: "9:00 AM", preview: "Building a remote-first creative team is all about trust and processes..." },
  { id: 5, title: "Community poll", platform: "Facebook", date: "Mar 14, 2026", time: "12:00 PM", preview: "What type of content do you want to see more of? Vote below!" },
  { id: 6, title: "Monthly recap carousel", platform: "Instagram", date: "Mar 15, 2026", time: "5:00 PM", preview: "Here's everything we accomplished this month — swipe to see highlights!" },
];

const container = { hidden: {}, show: { transition: { staggerChildren: 0.05 } } };
const item = { hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: [0.4, 0, 0.2, 1] as const } } };

const ScheduledPosts = () => {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1>Scheduled Posts</h1>
          <p className="text-muted-foreground text-sm mt-1">{posts.length} posts queued</p>
        </div>
        <Button variant="secondary" className="gap-2"><CalendarClock className="h-4 w-4" /> Calendar View</Button>
      </div>

      <motion.div variants={container} initial="hidden" animate="show" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {posts.map((post) => (
          <motion.div key={post.id} variants={item} className="card-interactive flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <span className="platform-badge">{post.platform}</span>
              <span className="text-xs text-muted-foreground">{post.date} · {post.time}</span>
            </div>
            <h3 className="text-sm font-semibold mb-2">{post.title}</h3>
            <p className="text-sm text-muted-foreground flex-1 line-clamp-2">{post.preview}</p>
            <div className="flex items-center gap-2 mt-4 pt-3 border-t">
              <Button variant="ghost" size="sm" className="gap-1.5 flex-1"><Pencil className="h-3 w-3" /> Edit</Button>
              <Button variant="ghost" size="sm" className="gap-1.5 text-destructive hover:text-destructive"><Trash2 className="h-3 w-3" /> Delete</Button>
            </div>
          </motion.div>
        ))}
      </motion.div>
    </motion.div>
  );
};

export default ScheduledPosts;
