"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { normalizeRoomCode, ROOM_CODE_LENGTH } from "@/lib/game/constants";
import { useI18n } from "@/lib/i18n/provider";

/** Asks for the five letters of a room and goes there. */
export function JoinDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t } = useI18n();
  const router = useRouter();
  const [code, setCode] = useState("");
  const complete = code.length === ROOM_CODE_LENGTH;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent closeLabel={t("common.close")} className="gap-4 sm:max-w-sm">
        <DialogTitle className="pane-title pr-8 text-xl">{t("home.join.title")}</DialogTitle>
        <DialogDescription className="font-display text-lg leading-snug text-drift">
          {t("home.join.hint")}
        </DialogDescription>
        <form
          className="flex gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (!complete) return;
            onOpenChange(false);
            router.push(`/room/${code}`);
          }}
        >
          <Input
            aria-label={t("home.join.title")}
            name="code"
            value={code}
            placeholder="KRAKN"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            autoFocus
            maxLength={ROOM_CODE_LENGTH}
            className="h-12 text-center text-3xl tracking-[0.3em] uppercase"
            onChange={(event) => setCode(normalizeRoomCode(event.target.value))}
          />
          <Button type="submit" variant="gold" disabled={!complete} className="h-12">
            {t("home.join.cta")}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
