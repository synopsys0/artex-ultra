"use client";

import { useRef, useState } from "react";

import { FolderPlus, ListTree, Redo2, RotateCcw, Undo2 } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { SidebarMenuButton } from "@/components/ui/sidebar";
import { defaultLayout, removeFolder, type SidebarLayout } from "@/navigation/sidebar/custom-layout";

import { SidebarBoard } from "./sidebar-board";
import { useSectionName, useSidebarLayout } from "./sidebar-layout";

import "@/styles/sidebar-editor.css";

type Prompt = { kind: "new" } | { kind: "reset" } | { kind: "rename"; id: string } | { kind: "delete"; id: string };

function FolderDialog({
  prompt,
  layout,
  onClose,
  onConfirm,
}: {
  prompt: Prompt;
  layout: SidebarLayout;
  onClose: () => void;
  onConfirm: (name: string) => void;
}) {
  const t = useTranslations("sidebarEditor");
  const nav = useTranslations("nav");
  const nameOf = useSectionName();
  const editing = prompt.kind === "new" || prompt.kind === "rename";
  const group = "id" in prompt ? layout.groups.find((g) => g.id === prompt.id) : undefined;
  const [value, setValue] = useState(group ? nameOf(group) : "");
  const input = useRef<HTMLInputElement>(null);
  const name = value.trim();
  const matches = (other: string) => other.normalize("NFKC").toLowerCase() === name.normalize("NFKC").toLowerCase();
  const duplicate =
    editing &&
    (matches(t("pinned")) ||
      matches(nav("group.manage")) ||
      layout.groups.some((g) => g.id !== group?.id && matches(nameOf(g))));
  const title = t({ new: "newFolder", rename: "rename", delete: "remove", reset: "reset" }[prompt.kind]);
  const confirm = t({ new: "create", rename: "apply", delete: "remove", reset: "resetConfirm" }[prompt.kind]);
  const invalid = editing && (!name || duplicate);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        className="sidebar-prompt"
        onOpenAutoFocus={(event) => {
          if (editing) {
            event.preventDefault();
            input.current?.focus();
            input.current?.select();
          }
        }}
      >
        <DialogHeader>
          <DialogTitle>
            {title}
            {prompt.kind === "delete" && group ? ` · ${nameOf(group)}` : ""}
          </DialogTitle>
          {editing ? (
            <DialogDescription className="sr-only">{t("folderName")}</DialogDescription>
          ) : (
            <DialogDescription>
              {prompt.kind === "delete" ? t("deleteHint", { group: nameOf(layout.groups[0]) }) : t("resetHint")}
            </DialogDescription>
          )}
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!invalid) onConfirm(name);
          }}
        >
          {editing && (
            <div className="mb-5 grid gap-2">
              <Label htmlFor="sidebar-folder-name">{t("folderName")}</Label>
              <Input
                id="sidebar-folder-name"
                ref={input}
                value={value}
                onChange={(event) => setValue(event.target.value)}
                maxLength={48}
                autoComplete="off"
                aria-invalid={duplicate}
                required
              />
              {duplicate && (
                <p role="alert" className="text-destructive text-sm">
                  {t("duplicate")}
                </p>
              )}
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={Boolean(invalid)} variant={editing ? "default" : "destructive"}>
              {confirm}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Editor({ onClose }: { onClose: () => void }) {
  const t = useTranslations("sidebarEditor");
  const { layout, base, save } = useSidebarLayout();
  const [original] = useState(layout);
  const [history, setHistory] = useState({ steps: [layout], index: 0 });
  const [prompt, setPrompt] = useState<Prompt | null>(null);
  const [expanded, setExpanded] = useState<string[]>([]);
  const scroll = useRef<HTMLDivElement>(null);
  const draft = history.steps[history.index];
  const dirty = JSON.stringify(original) !== JSON.stringify(draft);
  const conflict = JSON.stringify(original) !== JSON.stringify(layout);
  const defaultState = defaultLayout(base);
  const pristine = JSON.stringify(defaultState) === JSON.stringify(draft);

  function change(next: SidebarLayout) {
    if (JSON.stringify(next) === JSON.stringify(draft)) return;
    const steps = [...history.steps.slice(0, history.index + 1), next].slice(-50);
    setHistory({ steps, index: steps.length - 1 });
  }

  function toggle(id: string) {
    setExpanded((prev) => (prev.includes(id) ? prev.filter((other) => other !== id) : [...prev, id]));
  }

  function confirm(action: Prompt, name: string) {
    switch (action.kind) {
      case "new": {
        const id = `folder-${crypto.getRandomValues(new Uint32Array(3)).join("-")}`;
        const groups = [...draft.groups];
        const firstFolder = base.filter((section) => !section.icon).length;
        groups.splice(firstFolder, 0, { id, name, items: [] });
        change({ ...draft, groups });
        setExpanded((prev) => [...prev, id]);
        requestAnimationFrame(() =>
          scroll.current?.querySelector<HTMLElement>(`[data-folder-id="${id}"]`)?.scrollIntoView({ block: "nearest" }),
        );
        break;
      }
      case "rename":
        change({ ...draft, groups: draft.groups.map((g) => (g.id === action.id ? { ...g, name } : g)) });
        break;
      case "delete":
        change(removeFolder(draft, action.id));
        break;
      case "reset":
        change(defaultState);
        setExpanded([]);
        break;
    }
    setPrompt(null);
  }

  return (
    <>
      <SheetHeader className="sidebar-editor-head">
        <SheetTitle>{t("customize")}</SheetTitle>
        <SheetDescription>{t("description")}</SheetDescription>
      </SheetHeader>
      <div className="sidebar-editor-tools">
        <Button variant="outline" onClick={() => setPrompt({ kind: "new" })}>
          <FolderPlus />
          {t("newFolder")}
        </Button>
        <span className="flex-1" />
        <Button
          size="icon"
          variant="ghost"
          title={t("undo")}
          aria-label={t("undo")}
          disabled={!history.index}
          onClick={() => setHistory({ ...history, index: history.index - 1 })}
        >
          <Undo2 />
        </Button>
        <Button
          size="icon"
          variant="ghost"
          title={t("redo")}
          aria-label={t("redo")}
          disabled={history.index === history.steps.length - 1}
          onClick={() => setHistory({ ...history, index: history.index + 1 })}
        >
          <Redo2 />
        </Button>
      </div>
      <div ref={scroll} className="sidebar-editor-body">
        <SidebarBoard
          layout={draft}
          change={change}
          expanded={expanded}
          toggle={toggle}
          rename={(id) => setPrompt({ kind: "rename", id })}
          remove={(id) => setPrompt({ kind: "delete", id })}
        />
      </div>
      {conflict && (
        <p role="status" className="border-t bg-muted px-5 py-2 text-sm">
          {t("conflict")}
        </p>
      )}
      <div className="sidebar-editor-footer">
        <Button
          size="sm"
          variant="ghost"
          className="mr-auto"
          disabled={pristine}
          onClick={() => setPrompt({ kind: "reset" })}
        >
          <RotateCcw />
          {t("reset")}
        </Button>
        <SheetClose asChild>
          <Button variant="outline">{t("cancel")}</Button>
        </SheetClose>
        <Button
          disabled={!dirty}
          onClick={() => {
            save(draft);
            onClose();
          }}
        >
          {t(conflict ? "replace" : "save")}
        </Button>
      </div>
      {prompt && (
        <FolderDialog
          prompt={prompt}
          layout={draft}
          onClose={() => setPrompt(null)}
          onConfirm={(name) => confirm(prompt, name)}
        />
      )}
    </>
  );
}

export function CustomizeSidebar() {
  const { ready, user, base } = useSidebarLayout();
  const t = useTranslations("sidebarEditor");
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <SidebarMenuButton tooltip={t("customize")} aria-label={t("customize")} disabled={!ready}>
          <ListTree aria-hidden="true" />
          <span>{t("customize")}</span>
        </SidebarMenuButton>
      </SheetTrigger>
      <SheetContent className="sidebar-editor">
        <Editor key={JSON.stringify([user.username, user.role, base[0]?.id])} onClose={() => setOpen(false)} />
      </SheetContent>
    </Sheet>
  );
}
