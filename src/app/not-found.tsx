"use client";

import Link from "next/link";
import { Notice } from "@/components/site/notice";
import { buttonVariants } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/provider";

export default function NotFound() {
  const { t } = useI18n();
  return (
    <Notice creature="squid" title={t("notFound.title")} body={t("notFound.body")}>
      <Link href="/" className={buttonVariants({ variant: "default" })}>
        {t("common.home")}
      </Link>
    </Notice>
  );
}
