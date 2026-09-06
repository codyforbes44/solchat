import { avatarSeed } from "@/lib/solchat";
import { cn } from "@/lib/utils";

export function Identicon({
  id,
  label,
  size = 36,
  className,
}: {
  id: string;
  label: string;
  size?: number;
  className?: string;
}) {
  const angle = avatarSeed(id);
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-sm font-mono font-semibold uppercase text-primary-foreground",
        className,
      )}
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size / 2.6),
        backgroundImage: `linear-gradient(${angle}deg, oklch(0.6 0.253 302), oklch(0.85 0.196 164))`,
      }}
      aria-hidden
    >
      {label.slice(0, 2)}
    </span>
  );
}
