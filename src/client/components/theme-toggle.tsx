import { useEffect, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Moon02Icon, Sun03Icon } from "@hugeicons/core-free-icons";
import { Button } from "./ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "./ui/tooltip";

export function ThemeToggle() {
  const [dark, setDark] = useState(() =>
    typeof document !== "undefined"
      ? document.documentElement.classList.contains("dark")
      : false
  );

  useEffect(() => {
    const root = document.documentElement;
    if (dark) {
      root.classList.add("dark");
      localStorage.setItem("edgeform-theme", "dark");
    } else {
      root.classList.remove("dark");
      localStorage.setItem("edgeform-theme", "light");
    }
  }, [dark]);

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => setDark((prev) => !prev)}
            aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
          />
        }
      >
        <HugeiconsIcon
          icon={dark ? Sun03Icon : Moon02Icon}
          className="size-4 text-muted-foreground"
        />
      </TooltipTrigger>
      <TooltipContent>{dark ? "Light mode" : "Dark mode"}</TooltipContent>
    </Tooltip>
  );
}
