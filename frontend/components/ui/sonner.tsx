"use client"

import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from "lucide-react"
import { useDirection } from "@/components/ui/direction"

const Toaster = ({ ...props }: ToasterProps) => (
  <Sonner
    dir={useDirection()}
    position="bottom-center"
    theme="light"
    className="toaster group"
    icons={{
      success: <CircleCheckIcon className="size-4 text-green-600" />,
      info: <InfoIcon className="size-4 text-brand-600" />,
      warning: <TriangleAlertIcon className="size-4 text-amber-700" />,
      error: <OctagonXIcon className="size-4 text-destructive" />,
      loading: <Loader2Icon className="size-4 animate-spin" />,
    }}
    style={
      {
        "--normal-bg": "var(--popover)",
        "--normal-text": "var(--popover-foreground)",
        "--normal-border": "var(--border)",
        "--border-radius": "var(--radius)",
      } as React.CSSProperties
    }
    {...props}
  />
)

export { Toaster }
