"use client"

import * as React from "react"
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import { cn } from "cn"

import { Button } from "@/components/ui/button"
import { XIcon } from "lucide-react"

function Dialog({ ...props }: DialogPrimitive.Root.Props) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />
}

function DialogTrigger({ ...props }: DialogPrimitive.Trigger.Props) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />
}

function DialogPortal({ ...props }: DialogPrimitive.Portal.Props) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />
}

function DialogClose({ ...props }: DialogPrimitive.Close.Props) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />
}

function subscribeVisualViewport(callback: () => void) {
  const vv = window.visualViewport
  if (!vv) return () => {}
  vv.addEventListener("resize", callback)
  vv.addEventListener("scroll", callback)
  return () => {
    vv.removeEventListener("resize", callback)
    vv.removeEventListener("scroll", callback)
  }
}

function getKeyboardBottomInsetSnapshot(): number {
  const vv = window.visualViewport
  if (!vv) return 0
  if (Math.abs(vv.scale - 1) > 0.05) return 0
  const occludedBottom = Math.round(
    window.innerHeight - vv.height - vv.offsetTop
  )
  return occludedBottom > 100 ? occludedBottom : 0
}

function getKeyboardBottomInsetServerSnapshot(): number {
  return 0
}

function useKeyboardBottomInset() {
  return React.useSyncExternalStore(
    subscribeVisualViewport,
    getKeyboardBottomInsetSnapshot,
    getKeyboardBottomInsetServerSnapshot
  )
}

function DialogOverlay({
  className,
  ...props
}: DialogPrimitive.Backdrop.Props) {
  return (
    <DialogPrimitive.Backdrop
      data-slot="dialog-overlay"
      className={cn(
        "fixed inset-0 isolate z-50 bg-black/75 duration-150 supports-backdrop-filter:backdrop-blur-sm data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0",
        className
      )}
      {...props}
    />
  )
}

function DialogViewport({
  className,
  ...props
}: DialogPrimitive.Viewport.Props) {
  return (
    <DialogPrimitive.Viewport
      data-slot="dialog-viewport"
      className={cn(
        "fixed inset-0 z-50 flex overflow-auto overscroll-contain p-[max(0.75rem,env(safe-area-inset-top))] pr-[max(0.75rem,env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] desktop:p-6",
        className
      )}
      {...props}
    />
  )
}

function DialogContent({
  className,
  children,
  showCloseButton = true,
  initialFocus,
  ref,
  ...props
}: DialogPrimitive.Popup.Props & {
  showCloseButton?: boolean
  ref?: React.Ref<HTMLDivElement>
}) {
  const keyboardInset = useKeyboardBottomInset()
  const popupRef = React.useRef<HTMLDivElement>(null)

  const setPopupRef = React.useCallback(
    (node: HTMLDivElement | null) => {
      popupRef.current = node
      if (typeof ref === "function") {
        ref(node)
      } else if (ref) {
        ;(ref as React.MutableRefObject<HTMLDivElement | null>).current = node
      }
    },
    [ref]
  )

  const resolvedInitialFocus: DialogPrimitive.Popup.Props["initialFocus"] =
    initialFocus !== undefined
      ? initialFocus
      : (openType) => {
          if (openType === "touch") {
            return popupRef.current
          }
          if (
            openType !== "keyboard" &&
            typeof window !== "undefined" &&
            !window.matchMedia("(hover: hover) and (pointer: fine)").matches
          ) {
            return popupRef.current
          }
          return true
        }

  return (
    <DialogPortal>
      <DialogOverlay />
      <DialogViewport
        style={
          keyboardInset > 0
            ? { paddingBottom: `calc(${keyboardInset}px + 1rem)` }
            : undefined
        }
      >
        <DialogPrimitive.Popup
          ref={setPopupRef}
          initialFocus={resolvedInitialFocus}
          data-slot="dialog-content"
          className={cn(
            "relative m-auto grid w-full min-w-0 max-w-[min(92vw,24rem)] gap-4 rounded-xl bg-popover p-4 text-sm text-popover-foreground ring-1 ring-foreground/10 duration-100 outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
            className
          )}
          {...props}
        >
          {children}
          {showCloseButton && (
            <DialogPrimitive.Close
              data-slot="dialog-close"
              render={
                <Button
                  variant="ghost"
                  className="absolute top-2 right-2 z-10 size-11 cursor-pointer rounded-full text-zinc-300 hover:bg-white/10 hover:text-white"
                  size="icon"
                />
              }
            >
              <XIcon className="size-5" aria-hidden="true" />
              <span className="sr-only">Close</span>
            </DialogPrimitive.Close>
          )}
        </DialogPrimitive.Popup>
      </DialogViewport>
    </DialogPortal>
  )
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("flex flex-col gap-2", className)}
      {...props}
    />
  )
}

function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  showCloseButton?: boolean
}) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        "-mx-4 -mb-4 flex flex-col-reverse gap-2 rounded-b-xl border-t bg-muted/50 p-4 sm:flex-row sm:justify-end",
        className
      )}
      {...props}
    >
      {children}
      {showCloseButton && (
        <DialogPrimitive.Close render={<Button variant="outline" />}>
          Close
        </DialogPrimitive.Close>
      )}
    </div>
  )
}

function DialogTitle({ className, ...props }: DialogPrimitive.Title.Props) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn(
        "font-heading text-base leading-none font-medium",
        className
      )}
      {...props}
    />
  )
}

function DialogDescription({
  className,
  ...props
}: DialogPrimitive.Description.Props) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn(
        "text-sm text-muted-foreground *:[a]:underline *:[a]:underline-offset-3 *:[a]:hover:text-foreground",
        className
      )}
      {...props}
    />
  )
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
  DialogViewport,
}
