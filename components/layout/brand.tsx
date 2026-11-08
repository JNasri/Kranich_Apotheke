import Image from "next/image";
import { Plus } from "lucide-react";

export function Brand({
  name,
  logoUrl,
  compact = false,
}: {
  name: string;
  logoUrl?: string | null;
  compact?: boolean;
}) {
  return (
    <span className={`brand${compact ? " brand-compact" : ""}`}>
      <span className="brand-mark" aria-hidden="true">
        {logoUrl ? (
          <Image src={logoUrl} alt="" width={36} height={36} unoptimized />
        ) : (
          <Plus strokeWidth={1.8} />
        )}
      </span>
      <span className="brand-name">{name}</span>
    </span>
  );
}
