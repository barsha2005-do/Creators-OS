"use client";

import { motion } from "framer-motion";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";

const members = [
  { name: "Jordan Davis", email: "jordan@creators-os.io", role: "Admin", initials: "JD", posts: 45 },
  { name: "Alex Rivera", email: "alex@creators-os.io", role: "Editor", initials: "AR", posts: 32 },
  { name: "Sam Taylor", email: "sam@creators-os.io", role: "Editor", initials: "ST", posts: 28 },
  { name: "Morgan Lee", email: "morgan@creators-os.io", role: "Viewer", initials: "ML", posts: 0 },
];

const activity = [
  { user: "Alex Rivera", action: "Published a post to Instagram", time: "10m ago" },
  { user: "Sam Taylor", action: "Scheduled 3 posts for next week", time: "1h ago" },
  { user: "Jordan Davis", action: "Updated team permissions", time: "2h ago" },
  { user: "Alex Rivera", action: "Created a new carousel draft", time: "4h ago" },
  { user: "Sam Taylor", action: "Responded to 5 comments", time: "5h ago" },
];

const container = { hidden: {}, show: { transition: { staggerChildren: 0.05 } } };
const item = { hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: [0.4, 0, 0.2, 1] as const } } };

const Team = () => {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div>
        <h1>Team</h1>
        <p className="text-muted-foreground text-sm mt-1">Manage your team and track activity</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <div className="card-elevated">
            <h2 className="mb-4">Members</h2>
            <motion.div variants={container} initial="hidden" animate="show" className="space-y-3">
              {members.map((m) => (
                <motion.div key={m.name} variants={item} className="flex items-center gap-3 p-3 rounded-lg bg-secondary/50">
                  <Avatar className="h-9 w-9">
                    <AvatarFallback className="bg-primary text-primary-foreground text-xs">{m.initials}</AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium">{m.name}</p>
                    <p className="text-xs text-muted-foreground">{m.email}</p>
                  </div>
                  <Badge variant={m.role === "Admin" ? "default" : "secondary"}>{m.role}</Badge>
                  <span className="text-xs text-muted-foreground">{m.posts} posts</span>
                </motion.div>
              ))}
            </motion.div>
          </div>
        </div>

        <div className="card-elevated">
          <h2 className="mb-4">Recent Activity</h2>
          <div className="space-y-4">
            {activity.map((a, i) => (
              <div key={i} className="flex gap-3">
                <div className="h-2 w-2 rounded-full bg-primary mt-1.5 shrink-0" />
                <div>
                  <p className="text-sm"><span className="font-medium">{a.user}</span> {a.action}</p>
                  <p className="text-xs text-muted-foreground">{a.time}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default Team;
