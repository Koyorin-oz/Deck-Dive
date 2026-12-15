"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CopyIcon, MessageSquareIcon, MoreHorizontalIcon, Share2Icon, UserPlusIcon } from "lucide-react";
import { toast } from "sonner";
import { PlayerFields } from "@/components/create/player-fields";
import { DmPanel } from "@/components/friends/dm-panel";
import { CountBadge, FriendAvatar } from "@/components/friends/friend-avatar";
import { Sprite } from "@/components/sea/sprite";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useAccount } from "@/hooks/use-account";
import { useEnterRoom } from "@/hooks/use-enter-room";
import { refreshInbox, useInbox } from "@/hooks/use-inbox";
import { useProfile } from "@/hooks/use-profile";
import { useScene } from "@/hooks/use-scene";
import { api, errorKey } from "@/lib/client/api";
import {
  displayName,
  formatFriendCode,
  normalizeFriendCode,
  sortFriends,
  type FriendEntry,
  type FriendsList,
  type Person,
} from "@/lib/game/friends";
import type { MessageKey } from "@/lib/i18n/messages";
import { useI18n } from "@/lib/i18n/provider";
import { cn } from "@/lib/utils";

const REFRESH_MS = 15_000;
const noop = () => () => {};

type Listing = { status: "loading" } | { status: "ready"; list: FriendsList } | { status: "error" };

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-24 text-center">{children}</div>;
}

function Loading({ label }: { label: string }) {
  return (
    <Centered>
      <Sprite id="crab" size={64} className="animate-bob" />
      <p className="animate-blink font-display text-2xl tracking-[0.3em] text-drift">{label}</p>
    </Centered>
  );
}

/** The code to share, as text or as a link that fills it in. */
function YouPanel({ me }: { me: FriendsList["me"] }) {
  const { t } = useI18n();
  const origin = useSyncExternalStore(
    noop,
    () => window.location.origin,
    () => "",
  );
  const link = `${origin}/friends?add=${me.code}`;

  async function copy(value: string, done: MessageKey) {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(t(done));
    } catch {
      toast.error(t("error.generic"));
    }
  }

  async function share() {
    const text = t("friends.share.text", { code: formatFriendCode(me.code) });
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: "DeckDive", text, url: link });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    await copy(link, "friends.linkCopied");
  }

  return (
    <section className="panel flex flex-col gap-4 p-5">
      <h2 className="pane-title">{t("friends.you")}</h2>
      <div className="flex flex-col gap-2">
        <p className="font-display text-base tracking-[0.2em] text-drift uppercase">{t("friends.code")}</p>
        <p data-testid="friend-code" data-code={me.code} className="glow-lumen font-display text-5xl leading-none tracking-[0.12em] text-lumen">
          {formatFriendCode(me.code)}
        </p>
        <p className="font-display text-base leading-snug text-drift">{t("friends.code.hint")}</p>
        <div className="flex flex-wrap gap-2 pt-1">
          <button type="button" className="ghost-button px-3 py-1.5 text-base" onClick={() => void copy(me.code, "friends.copied")}>
            <CopyIcon className="size-4" />
            {t("friends.copy")}
          </button>
          <button type="button" data-testid="share-code" className="ghost-button px-3 py-1.5 text-base" onClick={() => void share()}>
            <Share2Icon className="size-4" />
            {t("friends.share")}
          </button>
        </div>
      </div>
    </section>
  );
}

/** The name and creature friends see: the ones this device plays under. */
function SeenAsPanel() {
  const { t } = useI18n();
  const profile = useProfile();
  return (
    <section className="panel flex flex-col gap-4 p-5">
      <h2 className="pane-title">{t("friends.seenAs")}</h2>
      <PlayerFields name={profile.name} avatar={profile.avatar} onName={profile.setName} onAvatar={profile.setAvatar} />
    </section>
  );
}

function AddFriend({ myCode, onAdded }: { myCode: string; onAdded: () => void }) {
  const { t } = useI18n();
  const params = useSearchParams();
  const shared = normalizeFriendCode(params.get("add") ?? "");
  const fromLink = shared !== null && shared !== myCode;
  const [value, setValue] = useState(fromLink ? formatFriendCode(shared) : "");
  const [pending, setPending] = useState(false);

  async function add() {
    const code = normalizeFriendCode(value);
    if (code === null) {
      toast.error(t("friends.add.invalid"));
      return;
    }
    setPending(true);
    try {
      const { relation, person } = await api.friends.request(code);
      const name = displayName(person);
      if (relation === "friends") toast.success(t("friends.accepted", { name }));
      else toast.success(t("friends.add.sent", { name }));
      setValue("");
      onAdded();
    } catch (error) {
      toast.error(t(errorKey(error)));
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="panel flex flex-col gap-3 p-5">
      <h2 className="pane-title">{t("friends.add")}</h2>
      {fromLink && value !== "" && <p className="font-display text-base leading-snug text-gold">{t("friends.add.fromLink")}</p>}
      <form
        className="flex gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          void add();
        }}
      >
        <Input
          aria-label={t("friends.add.label")}
          data-testid="add-code"
          value={value}
          placeholder="ABCD-2345"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={20}
          className="h-12 text-center text-2xl tracking-[0.2em] uppercase"
          onChange={(event) => setValue(event.target.value)}
        />
        <Button type="submit" variant="gold" data-testid="add-submit" disabled={pending || value.trim() === ""} className="h-12 shrink-0">
          <UserPlusIcon />
          {t("friends.add.cta")}
        </Button>
      </form>
    </section>
  );
}

function InvitesPanel() {
  const { t } = useI18n();
  const inbox = useInbox();
  const enter = useEnterRoom();
  if (!inbox || inbox.invites.length === 0) return null;
  return (
    <section data-testid="friend-invites" className="panel flex flex-col gap-3 p-5">
      <h2 className="pane-title">{t("friends.invites")}</h2>
      <ul className="flex flex-col">
        {inbox.invites.map((invite) => (
          <li key={invite.id} data-room={invite.room} className="flex items-center gap-3 border-b border-line/60 py-2 last:border-b-0">
            <FriendAvatar avatar={invite.from.avatar} online={invite.from.online} size={32} />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <p className="font-display text-lg leading-tight text-foam">
                {t("friends.invite.from", { name: displayName(invite.from), room: invite.room })}
              </p>
              <p className={cn("font-display text-sm leading-none tracking-[0.14em] uppercase", invite.mode === "party" ? "text-gold" : "text-lumen")}>
                {t(invite.mode === "party" ? "mode.party" : "mode.classic")}
              </p>
            </div>
            <button
              type="button"
              className={cn(buttonVariants({ variant: "gold", size: "sm" }), "h-8 px-3 text-base")}
              onClick={() => {
                void api.friends.read(invite.from.code).then(refreshInbox, () => undefined);
                void enter(invite.room);
              }}
            >
              {t("friends.join")} ▸
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function RequestsPanel({ list, onChange }: { list: FriendsList; onChange: () => void }) {
  const { t } = useI18n();
  const [pending, setPending] = useState<string | null>(null);
  if (list.incoming.length === 0 && list.outgoing.length === 0) return null;

  async function act(code: string, run: () => Promise<unknown>, done?: string) {
    setPending(code);
    try {
      await run();
      if (done) toast.success(done);
      onChange();
      void refreshInbox();
    } catch (error) {
      toast.error(t(errorKey(error)));
    } finally {
      setPending(null);
    }
  }

  return (
    <section data-testid="friend-requests" className="panel flex flex-col gap-3 p-5">
      <h2 className="pane-title">{t("friends.requests")}</h2>
      <ul className="flex flex-col">
        {list.incoming.map((person) => (
          <li key={person.code} data-code={person.code} data-kind="incoming" className="flex flex-wrap items-center gap-3 border-b border-line/60 py-2 last:border-b-0">
            <FriendAvatar avatar={person.avatar} size={32} />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="truncate font-display text-xl leading-none tracking-[0.08em] text-foam uppercase">{displayName(person)}</span>
              <span className="font-display text-sm leading-none tracking-[0.1em] text-gold">{t("friends.requests.incoming")}</span>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                data-testid="accept-request"
                disabled={pending === person.code}
                className={cn(buttonVariants({ variant: "gold", size: "sm" }), "h-8 px-3 text-base")}
                onClick={() =>
                  void act(person.code, () => api.friends.respond(person.code, true), t("friends.accepted", { name: displayName(person) }))
                }
              >
                {t("friends.accept")}
              </button>
              <button
                type="button"
                disabled={pending === person.code}
                className={cn(buttonVariants({ variant: "outline", size: "sm" }), "h-8 px-3 text-base")}
                onClick={() => void act(person.code, () => api.friends.respond(person.code, false))}
              >
                {t("friends.decline")}
              </button>
            </div>
          </li>
        ))}
        {list.outgoing.map((person) => (
          <li key={person.code} data-code={person.code} data-kind="outgoing" className="flex items-center gap-3 border-b border-line/60 py-2 last:border-b-0">
            <FriendAvatar avatar={person.avatar} size={32} />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="truncate font-display text-xl leading-none tracking-[0.08em] text-foam uppercase">{displayName(person)}</span>
              <span className="font-display text-sm leading-none tracking-[0.1em] text-drift">{t("friends.requests.outgoing")}</span>
            </div>
            <button
              type="button"
              disabled={pending === person.code}
              className={cn(buttonVariants({ variant: "outline", size: "sm" }), "h-8 px-3 text-base")}
              onClick={() => void act(person.code, () => api.friends.remove(person.code))}
            >
              {t("friends.cancel")}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function BlockedPanel({ list, onChange }: { list: FriendsList; onChange: () => void }) {
  const { t } = useI18n();
  if (list.blocked.length === 0) return null;
  return (
    <section className="panel flex flex-col gap-3 p-5">
      <h2 className="pane-title">{t("friends.blocked.title")}</h2>
      <ul className="flex flex-col">
        {list.blocked.map((person) => (
          <li key={person.code} className="flex items-center gap-3 border-b border-line/60 py-2 last:border-b-0">
            <FriendAvatar avatar={person.avatar} size={28} />
            <span className="min-w-0 flex-1 truncate font-display text-lg tracking-[0.08em] text-drift uppercase">{displayName(person)}</span>
            <button
              type="button"
              className="ghost-button px-3 py-1 text-sm"
              onClick={() =>
                void api.friends.block(person.code, false).then(onChange, (error: unknown) => toast.error(t(errorKey(error))))
              }
            >
              {t("friends.unblock")}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function FriendActions({ friend, onClose, onChange }: { friend: FriendEntry | null; onClose: () => void; onChange: () => void }) {
  const { t } = useI18n();
  const [pending, setPending] = useState(false);
  const name = friend ? displayName(friend) : "";

  async function run(action: () => Promise<unknown>, done: string) {
    setPending(true);
    try {
      await action();
      toast.success(done);
      onChange();
      onClose();
    } catch (error) {
      toast.error(t(errorKey(error)));
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={friend !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent closeLabel={t("common.close")} className="gap-4 sm:max-w-sm">
        <div className="flex items-center gap-3 pr-8">
          {friend && <FriendAvatar avatar={friend.avatar} online={friend.online} size={40} />}
          <DialogTitle className="truncate text-2xl tracking-[0.08em] uppercase">{name}</DialogTitle>
        </div>
        <DialogDescription className="sr-only">{t("friends.more", { name })}</DialogDescription>
        <div className="flex flex-col gap-2">
          <Button
            variant="outline"
            disabled={pending}
            data-testid="remove-friend"
            onClick={() => friend && void run(() => api.friends.remove(friend.code), t("friends.removed", { name }))}
          >
            {t("friends.remove")}
          </Button>
          <Button
            variant="destructive"
            disabled={pending}
            onClick={() => friend && void run(() => api.friends.block(friend.code, true), t("friends.blocked", { name }))}
          >
            {t("friends.block")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function FriendsListPanel({
  listing,
  open,
  onOpen,
  onMore,
  onRetry,
}: {
  listing: Listing;
  open: string | null;
  onOpen: (friend: FriendEntry) => void;
  onMore: (friend: FriendEntry) => void;
  onRetry: () => void;
}) {
  const { t } = useI18n();
  const inbox = useInbox();
  const unread = new Map(inbox?.threads.map((thread) => [thread.code, thread.unread]) ?? []);
  const friends = listing.status === "ready" ? sortFriends(listing.list.friends) : [];
  const online = friends.filter((friend) => friend.online).length;

  return (
    <section className="panel flex flex-col gap-3 p-5">
      <h2 className="pane-title">{t("friends.list")}</h2>
      {listing.status === "ready" && friends.length > 0 && (
        <p className="font-display text-base tracking-[0.14em] text-drift uppercase">{t("friends.list.count", { online, n: friends.length })}</p>
      )}
      {listing.status === "loading" && (
        <p className="animate-blink py-6 text-center font-display text-lg tracking-[0.14em] text-drift">{t("friends.loading")}</p>
      )}
      {listing.status === "error" && (
        <div className="flex flex-col items-center gap-3 py-6 text-center">
          <p className="font-display text-lg leading-snug text-coral">{t("friends.error")}</p>
          <button type="button" className="ghost-button px-3 py-1.5 text-base" onClick={onRetry}>
            {t("common.retry")}
          </button>
        </div>
      )}
      {listing.status === "ready" && friends.length === 0 && (
        <div className="flex flex-col items-center gap-2 py-6 text-center">
          <Sprite id="turtle" size={44} className="animate-bob opacity-80" />
          <p className="font-display text-lg leading-snug text-drift">{t("friends.empty")}</p>
        </div>
      )}
      {friends.length > 0 && (
        <ul data-testid="friends-list" className="flex flex-col">
          {friends.map((friend) => {
            const count = unread.get(friend.code) ?? 0;
            return (
              <li
                key={friend.code}
                data-code={friend.code}
                data-online={friend.online}
                className={cn(
                  "flex items-center gap-3 border-b border-line/60 py-2.5 last:border-b-0",
                  open === friend.code && "bg-lumen/5",
                )}
              >
                <FriendAvatar avatar={friend.avatar} online={friend.online} />
                <button type="button" className="flex min-w-0 flex-1 cursor-pointer flex-col items-start gap-1 text-left" onClick={() => onOpen(friend)}>
                  <span className="max-w-full truncate font-display text-xl leading-none tracking-[0.08em] text-foam uppercase">
                    {displayName(friend)}
                  </span>
                  <span className={cn("font-display text-sm leading-none tracking-[0.14em] uppercase", friend.online ? "text-kelp" : "text-drift")}>
                    {t(friend.online ? "friends.online" : "friends.offline")}
                  </span>
                </button>
                {count > 0 && <CountBadge value={count > 9 ? "9+" : count} data-testid="friend-unread" />}
                <button
                  type="button"
                  data-testid="open-chat"
                  aria-label={`${t("friends.message")} · ${displayName(friend)}`}
                  className={cn(buttonVariants({ variant: "secondary", size: "sm" }), "h-8 px-2.5 text-base")}
                  onClick={() => onOpen(friend)}
                >
                  <MessageSquareIcon />
                  <span className="max-sm:hidden">{t("friends.message")}</span>
                </button>
                <button
                  type="button"
                  aria-label={t("friends.more", { name: displayName(friend) })}
                  className={cn(buttonVariants({ variant: "ghost", size: "icon-sm" }), "size-8")}
                  onClick={() => onMore(friend)}
                >
                  <MoreHorizontalIcon />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** The friends page: your code, adding by code, requests, invites, the list with who is online, and messages. */
export function FriendsClient() {
  const { t } = useI18n();
  const me = useAccount();
  const inbox = useInbox();
  const params = useSearchParams();
  const [listing, setListing] = useState<Listing>({ status: "loading" });
  const [chat, setChat] = useState<string | null>(() => normalizeFriendCode(params.get("chat") ?? ""));
  const [actions, setActions] = useState<FriendEntry | null>(null);
  const signedIn = Boolean(me?.account);
  useScene({ waterline: "-45vh", depth: 0.14, reef: true });

  const [version, setVersion] = useState(0);
  const load = useCallback(() => setVersion((current) => current + 1), []);

  // A new request, a friend who just accepted or a new message reloads the list without waiting for the next refresh.
  const requests = inbox?.requests;
  const unreadKey = inbox?.threads.map((thread) => thread.code).join(",");

  useEffect(() => {
    if (!signedIn) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const fetchList = async () => {
      try {
        const list = await api.friends.list(controller.signal);
        setListing({ status: "ready", list });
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
  }, [signedIn, version, requests, unreadKey]);

  const openChat = useCallback((code: string | null) => {
    setChat(code);
    const url = new URL(window.location.href);
    if (code) url.searchParams.set("chat", code);
    else url.searchParams.delete("chat");
    window.history.replaceState(window.history.state, "", url);
  }, []);

  if (me === undefined) return <Loading label={t("common.loading")} />;
  if (me === null || !me.required) {
    return (
      <Centered>
        <Sprite id="turtle" size={64} className="animate-bob" />
        <p className="max-w-md font-display text-xl leading-snug text-drift">
          {t(me === null ? "friends.error" : "friends.unavailable")}
        </p>
      </Centered>
    );
  }
  if (!me.account) {
    const back = `/friends${params.size > 0 ? `?${params}` : ""}`;
    return (
      <div className="mx-auto flex w-full max-w-[520px] flex-1 flex-col justify-center gap-7 px-4 pt-16 pb-16">
        <section data-testid="friends-signin" className="panel flex flex-col items-center gap-4 p-6 text-center">
          <div className="flex items-end gap-2">
            <Sprite id="crab" size={48} className="animate-bob" />
            <Sprite id="jelly" size={40} className="animate-bob" style={{ animationDelay: "-1.2s" }} />
            <Sprite id="fish" size={44} className="animate-bob" style={{ animationDelay: "-0.6s" }} />
          </div>
          <h1 className="glitch glitch-sm text-4xl tracking-[0.08em] uppercase">{t("friends.signin.title")}</h1>
          <p className="font-display text-lg leading-snug text-drift">{t("friends.signin.body")}</p>
          <Link href={`/login?next=${encodeURIComponent(back)}`} className={buttonVariants({ variant: "gold", size: "lg" })}>
            {t("friends.signin.cta")}
          </Link>
        </section>
      </div>
    );
  }

  const list = listing.status === "ready" ? listing.list : null;
  const friends = list?.friends ?? [];
  const openFriend: Person | undefined = friends.find((friend) => friend.code === chat);

  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-7 px-4 pt-16 pb-16 sm:px-6">
      <header className="flex flex-col items-center gap-3 text-center">
        <h1 className="glitch glitch-sm text-6xl tracking-[0.1em] uppercase max-sm:text-5xl">{t("friends.title")}</h1>
        <p className="glow-lumen font-display text-xl leading-none tracking-[0.24em] text-lumen uppercase max-sm:text-lg">
          {t("friends.tagline")}
        </p>
      </header>

      <div className="grid items-start gap-7 lg:grid-cols-[340px_minmax(0,1fr)] xl:grid-cols-[340px_minmax(0,1fr)_420px]">
        {/* On a phone both columns melt into one list, with the name and creature last. */}
        <div className="flex flex-col gap-7 max-lg:contents">
          {list ? <YouPanel me={list.me} /> : null}
          <AddFriend myCode={list?.me.code ?? ""} onAdded={load} />
          <div className="max-lg:order-last">
            <SeenAsPanel />
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-7 max-lg:contents">
          <InvitesPanel />
          {list && <RequestsPanel list={list} onChange={load} />}
          <FriendsListPanel
            listing={listing}
            open={openFriend ? chat : null}
            onOpen={(friend) => openChat(friend.code)}
            onMore={setActions}
            onRetry={() => {
              setListing({ status: "loading" });
              load();
            }}
          />
          {list && <BlockedPanel list={list} onChange={load} />}
        </div>

        <div
          className={cn(
            openFriend
              ? "fixed inset-0 z-40 flex bg-abyss/95 sm:p-6 xl:sticky xl:top-16 xl:inset-auto xl:z-auto xl:bg-transparent xl:p-0"
              : "hidden xl:sticky xl:top-16 xl:flex",
            "xl:h-[min(72vh,680px)]",
          )}
        >
          {openFriend ? (
            <div className="mx-auto flex h-dvh w-full max-w-[560px] sm:h-full xl:max-w-none">
              <DmPanel key={openFriend.code} friend={openFriend} onClose={() => openChat(null)} />
            </div>
          ) : (
            <section className="panel flex w-full flex-col items-center justify-center gap-3 p-6 text-center">
              <MessageSquareIcon className="size-8 text-drift" />
              <p className="font-display text-lg text-drift">{t("dm.pick")}</p>
            </section>
          )}
        </div>
      </div>

      <FriendActions
        friend={actions}
        onClose={() => setActions(null)}
        onChange={() => {
          if (actions && actions.code === chat) openChat(null);
          load();
        }}
      />
    </div>
  );
}
