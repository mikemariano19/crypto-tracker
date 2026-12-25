"use client";

import { lazy, Suspense, useRef, useState } from "react";
import { Info } from "lucide-react";
import { cn } from "@/lib/utils";

const loadPopover = () => import("@/components/InfoTipPopover");
const InfoTipPopover = lazy(loadPopover);

type InfoTipProps = {
  title: string;
  description: string;
  // Optional exact figure, e.g. the full dollar amount behind "$2.85T".
  exactValue?: string;
  // The visible trigger, e.g. a stat's icon and label.
  children: React.ReactNode;
  className?: string;
  // For tight spots: the label alone is the trigger.
  hideIcon?: boolean;
};

/**
 * Explains a metric. Opens on hover (desktop), tap (mobile) and keyboard
 * focus + Enter. Rendered in a portal so cards with overflow-hidden can't
 * clip it, and it flips/shifts to stay on screen.
 *
 * Until someone points at, focuses or taps it, this is a plain button: the
 * popover mounts on first use. A page shows a dozen of these, and mounting
 * them all was a noticeable part of the load's blocking time on phones.
 */
export default function InfoTip({
  title,
  description,
  exactValue,
  children,
  className,
  hideIcon = false,
}: InfoTipProps) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [active, setActive] = useState(false);
  const [open, setOpen] = useState(false);

  // Fetch the popover's code as soon as interaction looks likely, so a tap
  // rarely waits on it.
  const activate = () => {
    if (active) return;
    void loadPopover();
    setActive(true);
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={`What is ${title}?`}
        aria-haspopup="dialog"
        aria-expanded={open}
        // Mouse only: a tap also fires pointerenter, which would open the
        // tip just before the click toggled it shut again.
        onPointerEnter={(event) => {
          if (event.pointerType !== "mouse") return;
          activate();
          setOpen(true);
        }}
        onPointerLeave={(event) => {
          if (event.pointerType === "mouse") setOpen(false);
        }}
        onPointerDown={activate}
        onFocus={activate}
        onClick={() => {
          activate();
          setOpen((value) => !value);
        }}
        className={cn(
          "group/info relative inline-flex cursor-help items-center gap-1.5 rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/50 after:absolute after:-inset-y-1.5 after:inset-x-0",
          className
        )}
      >
        {children}
        {!hideIcon && <Info className="h-3 w-3 shrink-0 opacity-50 transition-opacity group-hover/info:opacity-100" />}
      </button>

      {active && (
        <Suspense fallback={null}>
          <InfoTipPopover
            anchorRef={buttonRef}
            open={open}
            onOpenChange={setOpen}
            onHover={setOpen}
            title={title}
            description={description}
            exactValue={exactValue}
          />
        </Suspense>
      )}
    </>
  );
}
