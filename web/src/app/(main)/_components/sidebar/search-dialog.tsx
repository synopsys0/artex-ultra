"use client";

import * as React from "react";

import { useRouter } from "next/navigation";

import { Search } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { visibleNavigation } from "@/navigation/sidebar/navigation";
import type { NavSubItem } from "@/navigation/sidebar/sidebar-items";
import { usePreferencesStore } from "@/stores/preferences/preferences-provider";

export function SearchDialog({ role, iconOnly = false }: { role: string; iconOnly?: boolean }) {
  const field = React.useRef<HTMLInputElement>(null);
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const router = useRouter();
  const t = useTranslations("search");
  const tNav = useTranslations("nav");
  const spectrum = usePreferencesStore((s) => s.themePreset === "spectrum");
  const sections = visibleNavigation(role, spectrum);

  React.useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "j" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        if (e.repeat) return;
        setQuery("");
        setOpen((prev) => !prev);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  const handleOpenChange = (value: boolean) => {
    setOpen(value);
    if (!value) setQuery("");
  };

  const handleSelect = (item: NavSubItem) => {
    if (item.disabled) return;
    handleOpenChange(false);
    if (item.newTab) {
      window.open(item.url, "_blank", "noopener,noreferrer");
    } else {
      router.push(item.url);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button
          variant={iconOnly ? "ghost" : "link"}
          size={iconOnly ? "icon-sm" : "default"}
          aria-label={t("button")}
          aria-keyshortcuts="Meta+J Control+J"
          aria-haspopup="dialog"
          className={
            iconOnly
              ? "text-muted-foreground"
              : "spectrum-search px-0! font-normal text-muted-foreground hover:no-underline"
          }
        >
          <Search data-icon="inline-start" aria-hidden="true" />
          {!iconOnly && (
            <>
              <span>{t("button")}</span>
              <kbd className="inline-flex h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-medium text-xs">
                <span>⌘</span>J
              </kbd>
            </>
          )}
        </Button>
      </DialogTrigger>
      <DialogContent
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          field.current?.focus();
        }}
        className="spectrum-palette gap-1 p-2"
      >
        <DialogHeader className="px-2 pt-1 pb-2">
          <DialogTitle>{t("button")}</DialogTitle>
          <DialogDescription className="sr-only">{t("placeholder")}</DialogDescription>
        </DialogHeader>
        <Command>
          <CommandInput
            ref={field}
            aria-label={t("button")}
            placeholder={t("placeholder")}
            value={query}
            onValueChange={setQuery}
          />
          <CommandList>
            <CommandEmpty>{t("empty")}</CommandEmpty>
            {sections.map((section, index) => {
              const heading = tNav(`group.${section.id}`);
              return (
                <React.Fragment key={section.id}>
                  {index > 0 && <CommandSeparator />}
                  <CommandGroup heading={heading}>
                    {section.items
                      .filter((item) => query || (!item.disabled && !item.url.includes("coming-soon")))
                      .map((item) => {
                        const name = tNav.has(`item.${item.id}`) ? tNav(`item.${item.id}`) : item.title;
                        return (
                          <CommandItem
                            key={item.id}
                            value={`${heading} ${name}`}
                            disabled={item.disabled}
                            onSelect={() => handleSelect(item)}
                          >
                            {item.icon && <item.icon aria-hidden="true" />}
                            <span className="truncate">{name}</span>
                          </CommandItem>
                        );
                      })}
                  </CommandGroup>
                </React.Fragment>
              );
            })}
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
