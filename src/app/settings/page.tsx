"use client";

import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

const SettingsPage = () => {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-6 max-w-2xl">
      <div>
        <h1>Settings</h1>
        <p className="text-muted-foreground text-sm mt-1">Manage your account and preferences</p>
      </div>

      <div className="card-elevated space-y-6">
        <h2>Profile</h2>
        <div className="flex items-center gap-4">
          <Avatar className="h-16 w-16">
            <AvatarFallback className="bg-primary text-primary-foreground text-lg">JD</AvatarFallback>
          </Avatar>
          <div>
            <p className="font-semibold">Jordan Davis</p>
            <p className="text-sm text-muted-foreground">jordan@creators-os.io</p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Full Name</Label>
            <Input defaultValue="Jordan Davis" />
          </div>
          <div className="space-y-2">
            <Label>Email</Label>
            <Input defaultValue="jordan@creators-os.io" />
          </div>
        </div>
        <Button>Save Changes</Button>
      </div>

      <div className="card-elevated space-y-6">
        <h2>Connected Platforms</h2>
        {["Instagram", "YouTube", "LinkedIn", "X (Twitter)", "Facebook"].map((p) => (
          <div key={p} className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">{p}</p>
              <p className="text-xs text-muted-foreground">Connected</p>
            </div>
            <Switch defaultChecked />
          </div>
        ))}
      </div>

      <div className="card-elevated space-y-6">
        <h2>Notifications</h2>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Email notifications</p>
              <p className="text-xs text-muted-foreground">Receive email updates for important events</p>
            </div>
            <Switch defaultChecked />
          </div>
          <Separator />
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Push notifications</p>
              <p className="text-xs text-muted-foreground">Browser notifications for real-time updates</p>
            </div>
            <Switch />
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default SettingsPage;
