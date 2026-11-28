"use client";

import { RollLink } from "@/components/motion/text-roll";
import { usePauseMotion } from "@/lib/motion-pref";

type Door = { id: string; href: string; label: string; desc: string };

/** The three doors into Rootline. Rolls on hover and keyboard focus only; still when motion is paused. */
export function RollDoors({ doors }: { doors: Door[] }) {
  const still = usePauseMotion().paused;
  return (
    <ul className="grid gap-8">
      {doors.map((d) => (
        <li key={d.id} className="grid gap-1">
          <RollLink
            href={d.href}
            still={still}
            describedBy={`${d.id}-desc`}
            className="block w-fit min-h-11 rounded-[10px] text-ink no-underline"
            textClassName="py-1 font-display text-[1.75rem] leading-[1.45] sm:text-[2.25rem]"
          >
            {d.label}
          </RollLink>
          <p id={`${d.id}-desc`} className="max-w-[60ch] text-ink-soft">{d.desc}</p>
        </li>
      ))}
    </ul>
  );
}
