"use client";

import { motion } from "framer-motion";
import { TrendingUp, Clock, Award } from "lucide-react";
import {
  AreaChart, Area, BarChart, Bar, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";

const engagementComparison = [
  { month: "Jan", Instagram: 4.2, YouTube: 3.1, LinkedIn: 5.8, X: 2.4, Facebook: 3.9 },
  { month: "Feb", Instagram: 4.5, YouTube: 3.4, LinkedIn: 5.5, X: 2.7, Facebook: 4.0 },
  { month: "Mar", Instagram: 4.8, YouTube: 3.6, LinkedIn: 6.1, X: 2.9, Facebook: 4.1 },
  { month: "Apr", Instagram: 5.0, YouTube: 3.8, LinkedIn: 5.9, X: 3.1, Facebook: 4.3 },
  { month: "May", Instagram: 5.2, YouTube: 3.9, LinkedIn: 6.3, X: 2.8, Facebook: 4.5 },
  { month: "Jun", Instagram: 5.4, YouTube: 4.1, LinkedIn: 6.0, X: 3.2, Facebook: 4.4 },
];

const followerGrowth = [
  { week: "W1", followers: 2320000 },
  { week: "W2", followers: 2345000 },
  { week: "W3", followers: 2370000 },
  { week: "W4", followers: 2400000 },
];

const topPosts = [
  { title: "Product launch reel", platform: "Instagram", engagement: "12.4%", reach: "245K" },
  { title: "Industry insights article", platform: "LinkedIn", engagement: "8.7%", reach: "89K" },
  { title: "Tutorial video", platform: "YouTube", engagement: "7.2%", reach: "156K" },
  { title: "Hot take thread", platform: "X", engagement: "6.1%", reach: "312K" },
];

const bestTimes = [
  { day: "Monday", time: "9:00 AM", engagement: "High" },
  { day: "Wednesday", time: "12:00 PM", engagement: "Very High" },
  { day: "Friday", time: "5:00 PM", engagement: "High" },
  { day: "Saturday", time: "10:00 AM", engagement: "Medium" },
];

const colors = ["hsl(262,88%,65%)", "hsl(0,84%,60%)", "hsl(210,88%,55%)", "hsl(45,93%,47%)", "hsl(142,71%,45%)"];

const Analytics = () => {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div>
        <h1>Analytics</h1>
        <p className="text-muted-foreground text-sm mt-1">Data-driven insights across platforms</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card-elevated flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
            <Award className="h-5 w-5 text-primary" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Best Platform</p>
            <p className="font-semibold">LinkedIn</p>
            <p className="text-xs text-primary">6.1% avg engagement</p>
          </div>
        </div>
        <div className="card-elevated flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
            <TrendingUp className="h-5 w-5 text-primary" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Weekly Growth</p>
            <p className="stat-number font-semibold">+1,284</p>
            <p className="text-xs text-primary">followers this week</p>
          </div>
        </div>
        <div className="card-elevated flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
            <Clock className="h-5 w-5 text-primary" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Best Time to Post</p>
            <p className="font-semibold">Wed 12 PM</p>
            <p className="text-xs text-primary">Very High engagement</p>
          </div>
        </div>
      </div>

      <div className="card-elevated">
        <h2 className="mb-4">Engagement Comparison</h2>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={engagementComparison}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(214.3,31.8%,91.4%)" />
            <XAxis dataKey="month" tick={{ fontSize: 12 }} stroke="hsl(215,20%,65%)" />
            <YAxis tick={{ fontSize: 12 }} stroke="hsl(215,20%,65%)" tickFormatter={(v) => `${v}%`} />
            <Tooltip formatter={(v: number) => [`${v}%`]} />
            {["Instagram", "YouTube", "LinkedIn", "X", "Facebook"].map((p, i) => (
              <Line key={p} type="monotone" dataKey={p} stroke={colors[i]} strokeWidth={2} dot={false} />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card-elevated">
          <h2 className="mb-4">Follower Growth</h2>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={followerGrowth}>
              <defs>
                <linearGradient id="fgGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(262,88%,65%)" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="hsl(262,88%,65%)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(214.3,31.8%,91.4%)" />
              <XAxis dataKey="week" tick={{ fontSize: 12 }} stroke="hsl(215,20%,65%)" />
              <YAxis tick={{ fontSize: 12 }} stroke="hsl(215,20%,65%)" tickFormatter={(v) => `${(v / 1e6).toFixed(2)}M`} />
              <Tooltip formatter={(v: number) => [`${(v / 1e6).toFixed(3)}M`]} />
              <Area type="monotone" dataKey="followers" stroke="hsl(262,88%,65%)" fill="url(#fgGrad)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="card-elevated">
          <h2 className="mb-4">Post Engagement Leaderboard</h2>
          <div className="space-y-3">
            {topPosts.map((post, i) => (
              <div key={i} className="flex items-center gap-3 p-3 rounded-lg bg-secondary/50">
                <span className="text-sm font-semibold text-muted-foreground w-5">{i + 1}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{post.title}</p>
                  <span className="platform-badge mt-1">{post.platform}</span>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-sm font-semibold text-primary">{post.engagement}</p>
                  <p className="text-xs text-muted-foreground">{post.reach} reach</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card-elevated">
        <h2 className="mb-4 flex items-center gap-2"><Clock className="h-4 w-4" /> Best Times to Post</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {bestTimes.map((bt, i) => (
            <div key={i} className="p-4 rounded-lg bg-secondary/50 text-center">
              <p className="text-sm font-semibold">{bt.day}</p>
              <p className="stat-number text-lg text-primary mt-1">{bt.time}</p>
              <p className="text-xs text-muted-foreground mt-1">{bt.engagement}</p>
            </div>
          ))}
        </div>
      </div>
    </motion.div>
  );
};

export default Analytics;
