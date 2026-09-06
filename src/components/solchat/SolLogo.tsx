import mark from "@/assets/solchat-mark.png";
import { cn } from "@/lib/utils";

export function SolLogo({
  className,
  showWordmark = true,
  size = 32,
}: {
  className?: string;
  showWordmark?: boolean;
  size?: number;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <img
        src={mark}
        alt="SolChat"
        width={size}
        height={size}
        style={{ width: size, height: size }}
        className="shrink-0"
      />
      {showWordmark ? (
        <span className="font-display text-lg font-semibold tracking-tight text-foreground">
          Sol<span className="text-sol-gradient">Chat</span>
        </span>
      ) : null}
    </span>
  );
}
