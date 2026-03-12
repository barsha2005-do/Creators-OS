"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Image, Sparkles, Hash, Send, CalendarClock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

const platforms = [
  { id: "instagram", label: "Instagram" },
  { id: "facebook", label: "Facebook" },
  { id: "linkedin", label: "LinkedIn" },
  { id: "x", label: "X (Twitter)" },
  { id: "youtube", label: "YouTube" },
];

const suggestedHashtags = ["#contentcreator", "#buildinpublic", "#startup", "#socialmedia", "#growthhacking", "#digitalmarketing"];

const CreatePost = () => {
  const [caption, setCaption] = useState("");
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>(["instagram"]);

  const togglePlatform = (id: string) => {
    setSelectedPlatforms((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    );
  };

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div>
        <h1>Create Post</h1>
        <p className="text-muted-foreground text-sm mt-1">Publish across multiple platforms</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="card-elevated space-y-4">
            <h2>Caption</h2>
            <Textarea
              placeholder="Write your caption..."
              className="min-h-[120px] resize-none"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
            />
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" className="gap-1.5">
                <Sparkles className="h-3.5 w-3.5" /> AI Generate
              </Button>
              <span className="text-xs text-muted-foreground">{caption.length}/2,200</span>
            </div>
          </div>

          <div className="card-elevated space-y-4">
            <h2>Media</h2>
            <div className="border-2 border-dashed rounded-lg p-10 flex flex-col items-center gap-3 text-muted-foreground">
              <Image className="h-8 w-8" />
              <p className="text-sm">Drag & drop or click to upload images/video</p>
              <Button variant="secondary" size="sm">Browse Files</Button>
            </div>
          </div>

          <div className="card-elevated space-y-4">
            <h2>Platforms</h2>
            <div className="flex flex-wrap gap-4">
              {platforms.map((p) => (
                <label key={p.id} className="flex items-center gap-2 cursor-pointer">
                  <Checkbox
                    checked={selectedPlatforms.includes(p.id)}
                    onCheckedChange={() => togglePlatform(p.id)}
                  />
                  <span className="text-sm">{p.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="card-elevated space-y-4">
            <h2>Schedule</h2>
            <div className="flex gap-3">
              <Input type="date" className="max-w-[180px]" />
              <Input type="time" className="max-w-[140px]" />
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="card-elevated space-y-3">
            <h2 className="flex items-center gap-2"><Hash className="h-4 w-4" /> Hashtag Suggestions</h2>
            <div className="flex flex-wrap gap-2">
              {suggestedHashtags.map((tag) => (
                <button
                  key={tag}
                  onClick={() => setCaption((prev) => prev + " " + tag)}
                  className="platform-badge hover:bg-primary hover:text-primary-foreground transition-colors cursor-pointer"
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>

          <div className="card-elevated">
            <h2 className="mb-3">Live Preview</h2>
            <div className="rounded-lg bg-secondary p-4 text-sm">
              {caption || <span className="text-muted-foreground italic">Your caption will appear here...</span>}
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {selectedPlatforms.map((p) => (
                <span key={p} className="platform-badge">{p}</span>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Button className="gap-2"><Send className="h-4 w-4" /> Publish Now</Button>
            <Button variant="secondary" className="gap-2"><CalendarClock className="h-4 w-4" /> Schedule</Button>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default CreatePost;
