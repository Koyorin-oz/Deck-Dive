"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowLeftIcon, MailOpenIcon } from "lucide-react";
import { toast } from "sonner";
import { FriendAvatar } from "@/components/friends/friend-avatar";
import { useEnterRoom } from "@/hooks/use-enter-room";
import { refreshInbox } from "@/hooks/use-inbox";
import { api, errorKey } from "@/lib/client/api";
import {
  displayName,
  MAX_DM_CHARS,
  mergeMessages,
  THREAD_POLL_MS,
  type DirectMessage,
  type Person,
} from "@/lib/game/friends";
import { useI18n } from "@/lib/i18n/provider";
import { cn } from "@/lib/utils";

type Status = "loading" | "ready" | "error";

function Bubble({ message, friend, onJoin }: { message: DirectMessage; friend: Person; onJoin: (room: string) => void }) {
  const { t, locale } = useI18n();
  const time = new Date(message.at).toLocaleTimeString(locale === "fr" ? "fr-FR" : "en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
  if (message.kind === "invite" && message.room) {
    const name = displayName(friend);
    return (
      <li data-testid="dm-invite" className="flex justify-center py-1">
        <div className="flex max-w-[92%] flex-wrap items-center justify-center gap-x-3 gap-y-1.5 border border-gold/40 bg-gold/10 px-3 py-2 text-center">
          <span className="font-display text-base leading-snug text-gold">
            ► {t(message.mine ? "dm.invite.mine" : "dm.invite.theirs", { name, room: message.room })}
          </span>
          {!message.mine && message.live && (
            <button
              type="button"
              className="h-7 cursor-pointer bg-coral px-2.5 font-display text-base leading-none tracking-[0.14em] text-abyss uppercase shadow-[0_0_0_2px_var(--color-abyss),0_2px_0_2px_#7d1d3c] hover:brightness-110 active:translate-y-[2px]"
              onClick={() => onJoin(message.room!)}
            >
              {t("friends.join")} ▸
            </button>
          )}
          {!message.live && <span className="font-display text-sm tracking-[0.14em] text-drift uppercase">{t("dm.invite.over")}</span>}
        </div>
      </li>
    );
  }
  return (
    <li data-testid="dm-message" data-mine={message.mine} className={cn("flex", message.mine ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[80%] px-3 py-1.5 font-display text-lg leading-snug break-words",
          message.mine
            ? "bg-lumen/15 text-foam shadow-[inset_0_0_0_1px_rgb(77_227_255/0.45)]"
            : "bg-shallow text-foam shadow-[inset_0_0_0_1px_var(--color-line)]",
        )}
      >
        <p className="whitespace-pre-wrap">{message.body}</p>
        <p className={cn("mt-0.5 text-sm leading-none text-drift", message.mine && "text-right")}>{time}</p>
      </div>
    </li>
  );
}

/**
 * A conversation with one friend. It polls for new messages while open, and
 * loads older ones on demand. Full screen on a phone, a column on a wide screen.
 */
export function DmPanel({ friend, onClose }: { friend: Person; onClose: () => void }) {
  const { t } = useI18n();
  const enter = useEnterRoom();
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [more, setMore] = useState(false);
  const [status, setStatus] = useState<Status>("loading");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const log = useRef<HTMLOListElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const lastId = useRef(0);
  // What the scroll should do after the next render: stick to the bottom, or hold still while older messages come in.
  const scroll = useRef<{ kind: "bottom" } | { kind: "keep"; from: number } | null>(null);
  const code = friend.code;

  const nearBottom = () => {
    const element = log.current;
    return !element || element.scrollHeight - element.scrollTop - element.clientHeight < 80;
  };

  const add = useCallback((incoming: DirectMessage[], mode: "bottom" | "keep" | "auto") => {
    if (incoming.length === 0) return;
    const element = log.current;
    if (mode === "keep" && element) scroll.current = { kind: "keep", from: element.scrollHeight - element.scrollTop };
    else if (mode === "bottom" || nearBottom()) scroll.current = { kind: "bottom" };
    setMessages((current) => {
      const next = mergeMessages(current, incoming);
      lastId.current = next[next.length - 1]?.id ?? 0;
      return next;
    });
  }, []);

  useLayoutEffect(() => {
    const element = log.current;
    const want = scroll.current;
    if (!element || !want) return;
    element.scrollTop = want.kind === "bottom" ? element.scrollHeight : element.scrollHeight - want.from;
    scroll.current = null;
  }, [messages]);

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;

    const poll = async () => {
      if (document.visibilityState === "visible") {
        try {
          const page = await api.friends.thread(code, { after: lastId.current }, controller.signal);
          if (page.messages.some((message) => !message.mine)) void refreshInbox();
          add(page.messages, "auto");
        } catch {
          // A missed poll is retried by the next one.
        }
      }
      if (!controller.signal.aborted) timer = setTimeout(poll, THREAD_POLL_MS);
    };

    void (async () => {
      try {
        const page = await api.friends.thread(code, {}, controller.signal);
        add(page.messages, "bottom");
        setMore(page.more);
        setStatus("ready");
        void refreshInbox();
        timer = setTimeout(poll, THREAD_POLL_MS);
      } catch {
        if (!controller.signal.aborted) setStatus("error");
      }
    })();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [code, add]);

  async function older() {
    const first = messages[0]?.id;
    if (first === undefined) return;
    setLoadingOlder(true);
    try {
      const page = await api.friends.thread(code, { before: first });
      add(page.messages, "keep");
      setMore(page.more);
    } catch (error) {
      toast.error(t(errorKey(error)));
    } finally {
      setLoadingOlder(false);
    }
  }

  async function send() {
    const body = text.trim();
    if (body === "" || sending) return;
    setSending(true);
    try {
      const { message } = await api.friends.send(code, body);
      add([message], "bottom");
      setText("");
    } catch (error) {
      toast.error(t(errorKey(error)));
    } finally {
      setSending(false);
      input.current?.focus();
    }
  }

  const name = displayName(friend);
  return (
    <section data-testid="dm-panel" data-code={code} className="panel flex h-full min-h-0 w-full flex-col">
      <header className="flex items-center gap-3 border-b border-line/70 px-3 py-2.5">
        <button
          type="button"
          aria-label={t("dm.back")}
          title={t("dm.back")}
          className="chip-button size-9 shrink-0"
          onClick={onClose}
        >
          <ArrowLeftIcon className="size-4" />
        </button>
        <FriendAvatar avatar={friend.avatar} online={friend.online} size={32} />
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 className="truncate font-display text-2xl leading-none tracking-[0.08em] text-foam uppercase">{name}</h2>
          <p className={cn("font-display text-sm leading-none tracking-[0.14em] uppercase", friend.online ? "text-kelp" : "text-drift")}>
            {t(friend.online ? "friends.online" : "friends.offline")}
          </p>
        </div>
      </header>

      <ol
        ref={log}
        data-testid="dm-log"
        aria-live="polite"
        className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-3 py-3 [scrollbar-width:thin]"
      >
        {status === "ready" && more && (
          <li className="flex justify-center">
            <button
              type="button"
              disabled={loadingOlder}
              className="ghost-button px-3 py-1 text-sm disabled:opacity-60"
              onClick={() => void older()}
            >
              {t("dm.older")}
            </button>
          </li>
        )}
        {status === "loading" && (
          <li className="animate-blink m-auto font-display text-lg tracking-[0.14em] text-drift">{t("dm.loading")}</li>
        )}
        {status === "error" && <li className="m-auto text-center font-display text-lg text-coral">{t("dm.error")}</li>}
        {status === "ready" && messages.length === 0 && (
          <li className="m-auto flex flex-col items-center gap-2 text-center">
            <MailOpenIcon className="size-8 text-drift" />
            <span className="font-display text-lg text-drift">{t("dm.empty")}</span>
          </li>
        )}
        {messages.map((message) => (
          <Bubble
            key={message.id}
            message={message}
            friend={friend}
            onJoin={(room) => {
              void enter(room);
            }}
          />
        ))}
      </ol>

      <form
        className="flex gap-2 border-t border-line/70 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        <input
          ref={input}
          data-testid="dm-input"
          aria-label={t("dm.label")}
          placeholder={t("dm.placeholder", { name })}
          value={text}
          maxLength={MAX_DM_CHARS}
          autoComplete="off"
          enterKeyHint="send"
          disabled={status !== "ready"}
          onChange={(event) => setText(event.target.value)}
          className="h-11 w-full min-w-0 border-2 border-line bg-[#0b1526] px-3 font-display text-xl leading-none text-foam caret-coral outline-none transition-[border-color] placeholder:text-drift/55 focus-visible:border-lumen/65 disabled:opacity-50"
        />
        <button
          type="submit"
          data-testid="dm-send"
          disabled={sending || text.trim() === "" || status !== "ready"}
          className="h-11 shrink-0 cursor-pointer bg-coral px-4 font-display text-lg leading-none tracking-[0.16em] text-abyss uppercase outline-none transition-[filter,transform] select-none shadow-[0_0_0_2px_var(--color-abyss),0_2px_0_2px_#7d1d3c] hover:brightness-110 focus-visible:brightness-110 active:translate-y-[2px] disabled:cursor-default disabled:brightness-75"
        >
          {t("dm.send")}
        </button>
      </form>
    </section>
  );
}
