"use client"

import { Toaster as Sonner, type ToasterProps } from "sonner"

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="dark"
      position="top-center"
      className="toaster group no-print"
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "0px",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: "cn-toast font-display !text-lg !tracking-wide",
          description: "!font-display !text-base !text-drift",
          actionButton:
            "!h-8 !rounded-none !bg-coral !px-3 !font-display !text-base !tracking-[0.14em] !text-abyss !uppercase !shadow-[0_0_0_2px_var(--color-abyss),0_2px_0_2px_#7d1d3c] hover:!brightness-110",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
