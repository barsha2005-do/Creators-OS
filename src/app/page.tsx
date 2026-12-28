"use client";

import { motion } from "framer-motion";
import { Users, Heart, FileText, CalendarClock, TrendingUp, ArrowUpRight } from "lucide-react";
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

const stats = [
  { label: "Total Followers", value: "2.4M", change: "+1,284", icon: Users },
  { label: "Total Engagement", value: "4.8%", change: "+0.3%", icon: Heart },
  { label: "Total Posts", value: "1,847", change: "+23", icon: FileText },
  { label: "Scheduled Posts", value: "12", change: "3 today", icon: CalendarClock },
];

const followerData = [
  { month: "Jan", followers: 1800000 },
  { month: "Feb", followers: 1950000 },
  { month: "Mar", followers: 2050000 },
  { month: "Apr", followers: 2150000 },
  { month: "May", followers: 2280000 },
  { month: "Jun", followers: 2400000 },
];

const engagementData = [
  { platform: "Instagram", engagement: 5.2 },
  { platform: "YouTube", engagement: 3.8 },
  { platform: "LinkedIn", engagement: 6.1 },
  { platform: "X", engagement: 2.9 },
  { platform: "Facebook", engagement: 4.1 },
];

const recentNotifications = [
  { platform: "Instagram", message: "New comment on your latest reel", time: "2m ago" },
  { platform: "YouTube", message: "3 new subscribers", time: "15m ago" },
  { platform: "LinkedIn", message: "Your post was featured", time: "1h ago" },
];

const scheduledPosts = [
  { title: "Product launch announcement", platform: "Instagram", time: "Today, 3:00 PM" },
  { title: "Behind the scenes video", platform: "YouTube", time: "Tomorrow, 10:00 AM" },
  { title: "Industry insights thread", platform: "X", time: "Tomorrow, 2:00 PM" },
];

const container = { hidden: {}, show: { transition: { staggerChildren: 0.05 } } };
const item = { hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: [0.4, 0, 0.2, 1] as const } } };

const Dashboard = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1>Dashboard</h1>
        <p className="text-muted-foreground text-sm mt-1">Your creator command center</p>
      </div>

      <motion.div variants={container} initial="hidden" animate="show" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((s) => (
          <motion.div key={s.label} variants={item} className="card-elevated">
            <div className="flex items-center justify-between mb-3">
              <span className="text-muted-foreground text-sm">{s.label}</span>
              <s.icon className="h-4 w-4 text-muted-foreground" />
            </div>
            <div className="stat-number text-2xl">{s.value}</div>
            <div className="flex items-center gap-1 mt-1 text-xs text-primary">
              <TrendingUp className="h-3 w-3" />
              {s.change}
            </div>
          </motion.div>
        ))}
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="card-elevated">
          <h2 className="mb-4">Follower Growth</h2>
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={followerData}>
              <defs>
                <linearGradient id="followerGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(262,88%,65%)" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="hsl(262,88%,65%)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(214.3,31.8%,91.4%)" />
              <XAxis dataKey="month" tick={{ fontSize: 12 }} stroke="hsl(215,20%,65%)" />
              <YAxis tick={{ fontSize: 12 }} stroke="hsl(215,20%,65%)" tickFormatter={(v) => `${(v / 1000000).toFixed(1)}M`} />
              <Tooltip formatter={(v: number) => [`${(v / 1000000).toFixed(2)}M`, "Followers"]} />
              <Area type="monotone" dataKey="followers" stroke="hsl(262,88%,65%)" fill="url(#followerGrad)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="card-elevated">
          <h2 className="mb-4">Engagement by Platform</h2>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={engagementData}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(214.3,31.8%,91.4%)" />
              <XAxis dataKey="platform" tick={{ fontSize: 12 }} stroke="hsl(215,20%,65%)" />
              <YAxis tick={{ fontSize: 12 }} stroke="hsl(215,20%,65%)" tickFormatter={(v) => `${v}%`} />
              <Tooltip formatter={(v: number) => [`${v}%`, "Engagement"]} />
              <Bar dataKey="engagement" fill="hsl(262,88%,65%)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </motion.div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }} className="card-elevated">
          <div className="flex items-center justify-between mb-4">
            <h2>Recent Notifications</h2>
            <a href="/notifications" className="text-xs text-primary flex items-center gap-1">View all <ArrowUpRight className="h-3 w-3" /></a>
          </div>
          <div className="space-y-3">
            {recentNotifications.map((n, i) => (
              <div key={i} className="flex items-center gap-3 p-3 rounded-lg bg-secondary/50">
                <span className="platform-badge">{n.platform}</span>
                <span className="text-sm flex-1">{n.message}</span>
                <span className="text-xs text-muted-foreground">{n.time}</span>
              </div>
            ))}
          </div>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }} className="card-elevated">
          <div className="flex items-center justify-between mb-4">
            <h2>Upcoming Posts</h2>
            <a href="/scheduled" className="text-xs text-primary flex items-center gap-1">View all <ArrowUpRight className="h-3 w-3" /></a>
          </div>
          <div className="space-y-3">
            {scheduledPosts.map((p, i) => (
              <div key={i} className="flex items-center gap-3 p-3 rounded-lg bg-secondary/50">
                <span className="platform-badge">{p.platform}</span>
                <span className="text-sm flex-1 font-medium">{p.title}</span>
                <span className="text-xs text-muted-foreground">{p.time}</span>
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default Dashboard;
