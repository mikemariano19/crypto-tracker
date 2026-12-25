"use client";

import { Popover } from "radix-ui";

type InfoTipPopoverProps = {
  anchorRef: React.RefObject<HTMLButtonElement | null>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onHover: (inside: boolean) => void;
  title: string;
  description: string;
  exactValue?: string;
};

/**
 * The popover half of InfoTip, loaded on first interaction so pages with many
 * tips don't mount (or download) Radix's positioning code while hydrating.
 * The trigger stays InfoTip's own button, anchored through virtualRef, so it
 * is never swapped out under the pointer or keyboard focus.
 */
export default function InfoTipPopover({
  anchorRef,
  open,
  onOpenChange,
  onHover,
  title,
  description,
  exactValue,
}: InfoTipPopoverProps) {
  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Anchor virtualRef={anchorRef as React.RefObject<HTMLButtonElement>} />
      <Popover.Portal>
        <Popover.Content
          side="top"
          align="start"
          sideOffset={6}
          collisionPadding={12}
          // This is a hint, not a dialog: never move focus in or out.
          // Returning focus to the trigger on close made the browser draw a
          // keyboard focus ring around it after a plain mouse hover.
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => event.preventDefault()}
          // The trigger isn't a Radix Trigger, so a tap on it would count as
          // "outside", close the tip, and the click would reopen it.
          onInteractOutside={(event) => {
            if (anchorRef.current?.contains(event.target as Node)) event.preventDefault();
          }}
          onMouseEnter={() => onHover(true)}
          onMouseLeave={() => onHover(false)}
          className="z-50 max-w-72 rounded-lg border border-gray-200 bg-white p-3 text-left shadow-lg pop"
        >
          <p className="mb-1 text-xs font-semibold text-gray-900">{title}</p>
          <p className="text-xs leading-relaxed text-gray-600">{description}</p>
          {exactValue && (
            <p className="mt-2 flex items-baseline justify-between gap-3 border-t pt-2 text-xs">
              <span className="text-gray-500">Exact</span>
              <span className="font-semibold tabular-nums text-gray-900">{exactValue}</span>
            </p>
          )}
          <Popover.Arrow className="fill-white" />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
