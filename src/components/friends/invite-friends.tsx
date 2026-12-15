"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckIcon, UsersIcon } from "lucide-react";
import { toast } from "sonner";
import { FriendAvatar } from "@/components/friends/friend-avatar";
import { Sprite } from "@/components/sea/sprite";
import { buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useAccount } from "@/hooks/use-account";
import { api, errorKey } from "@/lib/client/api";
import { displayName, sortFriends, type FriendEntry } from "@/lib/game/friends";
import { useI18n } from "@/lib/i18n/provider";
import { cn } from "@/lib/utils";

const REFRESH_MS = 10_000;

type Listing = { status: "loading" } | { status: "ready"; friends: FriendEntry[] } | { status: "error" };

function FriendRow({
  friend,
  sent,
  pending,
  onInvite,
}: {
  friend: FriendEntry;
  sent: boolean;
  pending: boolean;
  onInvite: () => void;
}) {
  const { t } = useI18n();
  return (
    <li data-code={friend.code} className="flex items-center gap-3 border-b border-line/60 py-2 last:border-b-0">
      <FriendAvatar avatar={friend.avatar} online={friend.online} size={32} />
      <span className="min-w-0 flex-1 truncate font-display text-xl leading-none tracking-[0.08em] text-foam uppercase">
        {displayName(friend)}
      </span>
      <button
        type="button"
        data-testid="invite-friend"
        disabled={sent || pending}
        onClick={onInvite}
        className={cn(
          buttonVariants({ variant: sent ? "outline" : "gold", size: "sm" }),
          "h-8 px-3 text-base disabled:opacity-100",
          sent && "text-kelp",
        )}
      >
        {sent && <CheckIcon />}
        {t(sent ? "lobby.friends.sent" : "lobby.friends.invite")}
      </button>
    </li>
  );
}

function InviteList({ code, token }: { code: string; token: string }) {
  const { t } = useI18n();
  const [listing, setListing] = useState<Listing>({ status: "loading" });
  const [sent, setSent] = useState<Set<string>>(new Set());
  const [pending, setPending] = useState<string | null>(null);

  const [version, setVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const fetchList = async () => {
      try {
        const { friends } = await api.friends.list(controller.signal);
        setListing({ status: "ready", friends: sortFriends(friends) });
      } catch {
        if (controller.signal.aborted) return;
        setListing((current) => (current.status === "ready" ? current : { status: "error" }));
      }
      if (!controller.signal.aborted) timer = setTimeout(fetchList, REFRESH_MS);
    };
    void fetchList();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [version]);

  async function invite(friend: FriendEntry) {
    setPending(friend.code);
    try {
      await api.friends.invite(friend.code, code, token);
      setSent((current) => new Set(current).add(friend.code));
      toast.success(t("lobby.friends.sentToast", { name: displayName(friend) }));
    } catch (error) {
      toast.error(t(errorKey(error)));
    } finally {
      setPending(null);
    }
  }

  if (listing.status === "loading") {
    return <p className="animate-blink py-6 text-center font-display text-lg tracking-[0.14em] text-drift">{t("friends.loading")}</p>;
  }
  if (listing.status === "error") {
    return (
      <div className="flex flex-col items-center gap-3 py-4 text-center">
        <p className="font-display text-lg leading-snug text-coral">{t("friends.error")}</p>
        <button type="button" className="ghost-button px-3 py-1.5 text-base" onClick={() => {
            setListing({ status: "loading" });
            setVersion((current) => current + 1);
          }}>
          {t("common.retry")}
        </button>
      </div>
    );
  }
  if (listing.friends.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 py-4 text-center">
        <Sprite id="turtle" size={44} className="animate-bob opacity-80" />
        <p className="font-display text-lg leading-snug text-drift">{t("lobby.friends.empty")}</p>
        <Link href="/friends" target="_blank" className="ghost-button px-3 py-1.5 text-base">
          {t("lobby.friends.manage")} <span aria-hidden>▸</span>
        </Link>
      </div>
    );
  }

  const online = listing.friends.filter((friend) => friend.online);
  const offline = listing.friends.filter((friend) => !friend.online);
  const row = (friend: FriendEntry) => (
    <FriendRow
      key={friend.code}
      friend={friend}
      sent={sent.has(friend.code)}
      pending={pending === friend.code}
      onInvite={() => void invite(friend)}
    />
  );
  return (
    <div data-testid="invite-list" className="flex flex-col gap-4">
      <section className="flex flex-col gap-1">
        <h3 className="font-display text-base tracking-[0.2em] text-kelp uppercase">
          {t("lobby.friends.online")} · {online.length}
        </h3>
        {online.length > 0 ? (
          <ul className="flex flex-col">{online.map(row)}</ul>
        ) : (
          <p className="font-display text-base leading-snug text-drift">{t("lobby.friends.noneOnline")}</p>
        )}
      </section>
      {offline.length > 0 && (
        <section className="flex flex-col gap-1">
          <h3 className="font-display text-base tracking-[0.2em] text-drift uppercase">
            {t("lobby.friends.offline")} · {offline.length}
          </h3>
          <ul className="flex max-h-48 flex-col overflow-y-auto pr-1 [scrollbar-width:thin]">{offline.map(row)}</ul>
        </section>
      )}
    </div>
  );
}

/** The lobby button that sends friends an invite to this room, online ones first. */
export function InviteFriends({ code, token, className }: { code: string; token: string; className?: string }) {
  const { t } = useI18n();
  const me = useAccount();
  const [open, setOpen] = useState(false);
  if (!me?.required) return null;

  return (
    <>
      <button
        type="button"
        data-testid="invite-friends"
        className={cn("ghost-button px-3 py-1.5 text-base", className)}
        onClick={() => setOpen(true)}
      >
        <UsersIcon className="size-4" />
        {t("lobby.friends")}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent closeLabel={t("common.close")} className="gap-4 sm:max-w-md">
          <div className="flex flex-col gap-2">
            <DialogTitle className="pane-title pr-8 text-xl">{t("lobby.friends")}</DialogTitle>
            <DialogDescription className="font-display text-base leading-snug text-drift">
              {t("lobby.friends.sub", { code })}
            </DialogDescription>
          </div>
          {open &&
            (me.account ? (
              <InviteList code={code} token={token} />
            ) : (
              <div className="flex flex-col items-center gap-3 py-2 text-center">
                <p className="font-display text-lg leading-snug text-foam">{t("lobby.friends.signin")}</p>
                <Link
                  href={`/login?next=${encodeURIComponent(`/room/${code}`)}`}
                  className={buttonVariants({ variant: "gold" })}
                >
                  {t("friends.signin.cta")}
                </Link>
              </div>
            ))}
        </DialogContent>
      </Dialog>
    </>
  );
}
