import Link from "next/link";
import { ShelfThumbnail } from "@/app/[locale]/me/collection/shelf/_shelf";
import { Avatar } from "@/components/avatar";
import type { PublicShelf } from "@/lib/shelves/load-public-shelves";

export function PublicShelfCard({ shelf }: { shelf: PublicShelf }) {
  const displayName = shelf.user.display_name || `@${shelf.user.username}`;
  return (
    <div className="flex flex-col gap-2">
      <Link
        href={`/profile/${shelf.user.username}`}
        className="group flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground"
      >
        <Avatar
          name={displayName}
          avatarUrl={shelf.user.avatar_url}
          size={20}
        />
        <span className="truncate font-medium">{displayName}</span>
      </Link>
      <ShelfThumbnail
        bottles={shelf.bottles}
        theme={shelf.theme}
        name={shelf.name}
        count={shelf.totalCount}
        href={`/profile/${shelf.user.username}/shelf/${shelf.id}`}
      />
    </div>
  );
}
