"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Sparkles, Hash, TrendingUp, Clock, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

const suggestions = [
  { icon: TrendingUp, label: "Predicted Engagement", value: "High", detail: "Based on your posting history and audience activity" },
  { icon: Clock, label: "Best Time to Post", value: "Wed 12:00 PM", detail: "Your audience is most active during this window" },
  { icon: Hash, label: "Suggested Hashtags", value: "#startup #contentcreator #buildinpublic #growthhacking", detail: "Trending hashtags relevant to your niche" },
];

const captionIdeas = [
  "Just shipped a new feature that changes everything. Here's the story behind it 🧵",
  "3 lessons I learned building in public this month. Number 2 surprised me.",
  "The content creation workflow that saves me 10 hours every week. Let me show you how →",
];

const AIAssistant = () => {
  const [input, setInput] = useState("");
  const [generatedCaption, setGeneratedCaption] = useState("");

  const handleGenerate = () => {
    setGeneratedCaption(captionIdeas[Math.floor(Math.random() * captionIdeas.length)]);
  };

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2"><Sparkles className="h-6 w-6 text-primary" /> AI Creator Assistant</h1>
        <p className="text-muted-foreground text-sm mt-1">AI-powered tools to optimize your content</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {suggestions.map((s, i) => (
          <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }} className="card-elevated">
            <div className="flex items-center gap-2 mb-3">
              <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center">
                <s.icon className="h-4 w-4 text-primary" />
              </div>
              <span className="text-sm font-semibold">{s.label}</span>
            </div>
            <p className="text-lg font-semibold text-primary">{s.value}</p>
            <p className="text-xs text-muted-foreground mt-1">{s.detail}</p>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card-elevated space-y-4">
          <h2 className="flex items-center gap-2"><Zap className="h-4 w-4" /> Caption Generator</h2>
          <Textarea
            placeholder="Describe your post topic or paste a draft..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className="min-h-[100px] resize-none"
          />
          <Button onClick={handleGenerate} className="gap-2"><Sparkles className="h-4 w-4" /> Generate Caption</Button>
          {generatedCaption && (
            <div className="rounded-lg bg-secondary p-4">
              <p className="text-xs text-muted-foreground mb-1">Generated Caption</p>
              <p className="text-sm">{generatedCaption}</p>
            </div>
          )}
        </div>

        <div className="card-elevated space-y-4">
          <h2>Content Improvement Tips</h2>
          <div className="space-y-3">
            <div className="p-3 rounded-lg bg-secondary/50">
              <p className="text-sm font-medium">Use more carousel posts</p>
              <p className="text-xs text-muted-foreground mt-0.5">Carousels get 2.3x more engagement on your Instagram</p>
            </div>
            <div className="p-3 rounded-lg bg-secondary/50">
              <p className="text-sm font-medium">Post more threads on X</p>
              <p className="text-xs text-muted-foreground mt-0.5">Your threads get 4x more impressions than single tweets</p>
            </div>
            <div className="p-3 rounded-lg bg-secondary/50">
              <p className="text-sm font-medium">Add captions to YouTube Shorts</p>
              <p className="text-xs text-muted-foreground mt-0.5">Videos with captions see 28% more watch time</p>
            </div>
            <div className="p-3 rounded-lg bg-secondary/50">
              <p className="text-sm font-medium">Engage in first 30 minutes</p>
              <p className="text-xs text-muted-foreground mt-0.5">Responding to comments early boosts algorithmic reach</p>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default AIAssistant;
