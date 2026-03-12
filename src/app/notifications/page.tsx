"use client";

import { motion } from "framer-motion";
import { MessageCircle, Heart, AtSign, UserPlus } from "lucide-react";

const notifications = [
  { platform: "Instagram", message: "New comment on your post: \"Love this content!\"", time: "2m ago", type: "comment", icon: MessageCircle },
  { platform: "LinkedIn", message: "Sarah Chen liked your post about remote work", time: "15m ago", type: "like", icon: Heart },
  { platform: "YouTube", message: "3 new subscribers to your channel", time: "32m ago", type: "subscriber", icon: UserPlus },
  { platform: "X", message: "@techfluencer mentioned you in a thread", time: "1h ago", type: "mention", icon: AtSign },
  { platform: "Facebook", message: "Your post reached 5,000 people", time: "2h ago", type: "like", icon: Heart },
  { platform: "Instagram", message: "New comment: \"Can you make a tutorial on this?\"", time: "3h ago", type: "comment", icon: MessageCircle },
  { platform: "YouTube", message: "Your video hit 10K views!", time: "4h ago", type: "like", icon: Heart },
  { platform: "LinkedIn", message: "5 people viewed your profile", time: "5h ago", type: "mention", icon: AtSign },
];

const container = { hidden: {}, show: { transition: { staggerChildren: 0.04 } } };
const item = { hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: [0.4, 0, 0.2, 1] as const } } };

const Notifications = () => {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div>
        <h1>Notifications</h1>
        <p className="text-muted-foreground text-sm mt-1">All platforms, one feed</p>
      </div>

      <motion.div variants={container} initial="hidden" animate="show" className="space-y-2">
        {notifications.map((n, i) => (
          <motion.div key={i} variants={item} className="card-elevated flex items-center gap-4 !p-4">
            <div className="h-9 w-9 rounded-lg bg-secondary flex items-center justify-center shrink-0">
              <n.icon className="h-4 w-4 text-muted-foreground" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-0.5">
                <span className="platform-badge">{n.platform}</span>
              </div>
              <p className="text-sm truncate">{n.message}</p>
            </div>
            <span className="text-xs text-muted-foreground shrink-0">{n.time}</span>
          </motion.div>
        ))}
      </motion.div>
    </motion.div>
  );
};

export default Notifications;
