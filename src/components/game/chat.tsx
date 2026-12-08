"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { avatarColor } from "@/components/sea/sprite";
import { api, errorKey } from "@/lib/client/api";
import { MAX_CHAT_CHARS } from "@/lib/game/constants";
import type { PublicState } from "@/lib/game/types";
import { useI18n } from "@/lib/i18n/provider";
import { cn } from "@/lib/utils";

interface ChatProps {
  code: string;
  token: string;
  state: PublicState;
  apply: (state: PublicState) => void;
  className?: string;
}

/** The room's chat: what divers say, and the lines the room writes when someone comes in. */
export function Chat({ code, token, state, apply, className }: ChatProps) {
  const { t } = useI18n();
  const log = useRef<HTMLOListElement>(null);
  const [value, setValue] = useState("");
  const [pending, setPending] = useState(false);
  const lastId = state.chat[state.chat.length - 1]?.id ?? 0;
  const colors = new Map(state.players.map((player) => [player.id, avatarColor(player.avatar)]));

  // Keeps the newest line in view, the way a chat reads.
  useEffect(() => {
    const element = log.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [lastId]);

  async function send() {
    const text = value.trim();
    if (text === "" || pending) return;
    setPending(true);
    try {
      apply(await api.chat(code, token, text));
      setValue("");
    } catch (error) {
      toast.error(t(errorKey(error)));
    } finally {
      setPending(false);
    }
  }

  return (
    <section className={cn("panel flex flex-col gap-3 p-4", className)}>
      <h2 className="pane-title">{t("chat.title")}</h2>
      <ol
        ref={log}
        data-testid="chat-log"
        aria-live="polite"
        className="flex h-36 flex-col gap-1 overflow-y-auto pr-1 font-display text-lg leading-tight [scrollbar-width:thin]"
      >
        {state.chat.map((message) =>
          message.kind === "chat" ? (
            <li key={message.id} className="break-words">
              <span
                className="mr-2 tracking-[0.08em] uppercase"
                style={{ color: colors.get(message.playerId ?? "") ?? "var(--color-lumen)" }}
              >
                {message.name}
              </span>
              <span className="text-foam">{message.text}</span>
            </li>
          ) : (
            <li key={message.id} className="tracking-[0.04em] text-drift">
              <span aria-hidden className="text-coral">
                ►{" "}
              </span>
              {t(`chat.${message.kind}`, { name: message.name })}
            </li>
          ),
        )}
      </ol>
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        <input
          data-testid="chat-input"
          aria-label={t("chat.label")}
          placeholder={t("chat.placeholder")}
          value={value}
          maxLength={MAX_CHAT_CHARS}
          autoComplete="off"
          enterKeyHint="send"
          onChange={(event) => setValue(event.target.value)}
          className="h-9 w-full min-w-0 border-2 border-line bg-[#0b1526] px-2.5 font-display text-xl leading-none text-foam caret-coral outline-none transition-[border-color] placeholder:text-drift/55 focus-visible:border-lumen/65"
        />
        <button
          type="submit"
          data-testid="chat-send"
          disabled={pending || value.trim() === ""}
          className="h-9 shrink-0 cursor-pointer bg-coral px-3 font-display text-lg leading-none tracking-[0.16em] text-abyss uppercase outline-none transition-[filter,transform] select-none shadow-[0_0_0_2px_var(--color-abyss),0_2px_0_2px_#7d1d3c] hover:brightness-110 focus-visible:brightness-110 active:translate-y-[2px] disabled:cursor-default disabled:brightness-75"
        >
          {t("chat.send")}
        </button>
      </form>
    </section>
  );
}
