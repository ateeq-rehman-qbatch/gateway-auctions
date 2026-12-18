import * as React from "react"

import { cn } from "@/lib/utils"
import { controlBase, controlDisabled, controlFocus, controlInvalid } from "./control"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        controlBase,
        controlFocus,
        controlInvalid,
        controlDisabled,
        "min-h-28 resize-y px-3.5 py-3 outline-none placeholder:text-muted-foreground",
        className,
      )}
      {...props}
    />
  )
}

export { Textarea }
