"use client";

import { Command, Eye, Inbox, LogOut, Menu, MessageCircle, ToggleLeft } from "lucide-react";
import { TooltipToolbar, type ToolbarItem } from "@/components/nav/TooltipToolbar";

/** The original Skiper 43 page, reproduced for side-by-side comparison. Not linked from the product. */
const items: ToolbarItem[] = [
  { icon: <MessageCircle className="h-full w-full" />, label: "Comment", labelHasKeyword: ["C"] },
  { icon: <Inbox className="h-full w-full" />, label: "Inbox", hasBadge: true },
  { icon: <ToggleLeft className="h-full w-full" />, label: "Feature Flags" },
  { icon: <Eye className="h-full w-full" strokeDasharray="3.5" />, label: "Draft Mode" },
  { icon: <LogOut className="h-full w-full -rotate-90" />, label: "Share" },
  { icon: <Menu className="h-full w-full" />, label: "Menu", hasBadge: true, labelHasKeyword: [<Command key="cmd" className="size-2.5" />, "K"] },
];

export default function ToolbarDemoPage() {
  return (
    <main className="grid min-h-dvh place-items-center bg-[#f5f4f3]">
      <TooltipToolbar items={items} />
    </main>
  );
}
