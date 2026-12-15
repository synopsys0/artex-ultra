"use client";

import { useState } from "react";

import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  Ellipsis,
  Folder,
  GripVertical,
  LayoutGrid,
  type LucideIcon,
  Pencil,
  Pin,
  PinOff,
  Trash2,
} from "lucide-react";
import { useTranslations } from "next-intl";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { moveFolder, movePage, type SidebarLayout, togglePin } from "@/navigation/sidebar/custom-layout";
import type { NavSubItem } from "@/navigation/sidebar/sidebar-items";

import { useSectionName, useSidebarLayout } from "./sidebar-layout";

interface BoardProps {
  layout: SidebarLayout;
  change: (next: SidebarLayout) => void;
  expanded: string[];
  toggle: (id: string) => void;
  rename: (id: string) => void;
  remove: (id: string) => void;
}
interface Group {
  id: string;
  label: string;
  icon: LucideIcon;
  items: string[];
  folderIndex: number;
}
interface Place {
  group: Group;
  index: number;
  page?: string;
  label: string;
}

function usePosition(place: Place) {
  const id = place.page ?? `group:${place.group.id}`;
  const disabled = !place.page && place.group.folderIndex === -1;
  const drag = useDraggable({ id, data: place, disabled });
  const drop = useDroppable({ id, data: place });
  const t = useTranslations("sidebarEditor");
  return {
    bind: {
      ref: (node: HTMLDivElement | null) => {
        drag.setNodeRef(node);
        drop.setNodeRef(node);
      },
      "data-over": (drop.isOver && !drag.isDragging) || undefined,
      "data-dragging": drag.isDragging || undefined,
    },
    grip: !disabled && (
      <button
        className="sb-grip"
        type="button"
        ref={drag.setActivatorNodeRef}
        {...drag.attributes}
        {...drag.listeners}
        aria-label={t("drag", { name: place.label })}
      >
        <GripVertical />
      </button>
    ),
  };
}

function ReorderOptions({ index, count, move }: { index: number; count: number; move: (index: number) => void }) {
  const t = useTranslations("sidebarEditor");
  return (
    <>
      <DropdownMenuItem disabled={index === 0} onSelect={() => move(index - 1)}>
        <ArrowUp />
        {t("moveUp")}
      </DropdownMenuItem>
      <DropdownMenuItem disabled={index >= count - 1} onSelect={() => move(index + 1)}>
        <ArrowDown />
        {t("moveDown")}
      </DropdownMenuItem>
    </>
  );
}

// The old row unmounts on a cross-group move. Keep keyboard users at the
// new location, including the header of a collapsed destination folder.
function focusMovedRow(id: string, destination: string, button: "pin" | "move") {
  requestAnimationFrame(() => {
    const folder = document.querySelector(`.sidebar-editor [data-folder-id="${destination}"]`);
    const control =
      folder?.querySelector<HTMLElement>(`[data-page-id="${id}"] [data-editor-action="${button}"]`) ??
      folder?.querySelector<HTMLElement>("button.sb-toggle");
    control?.focus();
  });
}

function EditorRow({
  item,
  group,
  index,
  groups,
  layout,
  change,
}: {
  item: NavSubItem;
  group: Group;
  index: number;
  groups: Group[];
  layout: SidebarLayout;
  change: BoardProps["change"];
}) {
  const t = useTranslations("sidebarEditor");
  const nav = useTranslations("nav");
  const name = nav.has(`item.${item.id}`) ? nav(`item.${item.id}`) : item.title;
  const { bind, grip } = usePosition({ page: item.id, group, index, label: name });
  const pinned = group.id === "pinned";
  const pinLabel = t(pinned ? "unpin" : "pin", { name });
  const owner = pinned ? layout.groups.find((g) => g.items.includes(item.id)) : null;
  const nameOf = useSectionName();

  return (
    <div {...bind} className="sb-editor-item" data-page-id={item.id}>
      {grip}
      {item.icon && <item.icon aria-hidden="true" />}
      <span className="sb-editor-text">
        <span>{name}</span>
        {owner && <small>{t("pinnedFrom", { group: nameOf(owner) })}</small>}
      </span>
      <button
        className="sb-icon"
        type="button"
        data-editor-action="pin"
        onClick={(event) => {
          change(togglePin(layout, item.id));
          if (event.detail === 0) focusMovedRow(item.id, owner?.id ?? "pinned", "pin");
        }}
        aria-label={pinLabel}
        title={pinLabel}
        data-pinned={pinned || undefined}
      >
        {pinned ? <PinOff /> : <Pin />}
      </button>
      <DropdownMenu>
        <DropdownMenuTrigger
          data-editor-action="move"
          className="sb-icon"
          aria-label={t("move", { name })}
          title={t("move", { name })}
        >
          <Ellipsis />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="sb-editor-menu" collisionPadding={10}>
          <ReorderOptions
            index={index}
            count={group.items.length}
            move={(i) => change(movePage(layout, item.id, group.id, i))}
          />
          <DropdownMenuSeparator />
          <DropdownMenuLabel>{t("moveTo")}</DropdownMenuLabel>
          {groups
            .filter((dest) => dest.id !== group.id)
            .map((dest) => (
              <DropdownMenuItem
                key={dest.id}
                onSelect={() => {
                  change(movePage(layout, item.id, dest.id));
                  focusMovedRow(item.id, dest.id, "move");
                }}
              >
                <dest.icon />
                <span>{dest.label}</span>
              </DropdownMenuItem>
            ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

function GroupHeading({
  group,
  open,
  count,
  toggle,
  rename,
  remove,
  layout,
  change,
}: BoardProps & { group: Group; open: boolean; count: number }) {
  const t = useTranslations("sidebarEditor");
  const { bind, grip } = usePosition({ group, index: group.folderIndex, label: group.label });
  const pinned = group.id === "pinned";
  const folder = group.folderIndex >= 0;
  const custom = group.id.startsWith("folder-");
  const heading = (
    <>
      <group.icon />
      <span className="sb-group-title">{group.label}</span>
      <span className="sb-counter">{group.items.length}</span>
    </>
  );
  return (
    <div {...bind} className="sb-editor-target">
      <div className="sb-group-header">
        {grip}
        {folder ? (
          <button className="sb-toggle" type="button" onClick={() => toggle(group.id)} aria-expanded={open}>
            {heading}
            <ChevronDown className="sb-chevron" />
          </button>
        ) : (
          <h3 className="sb-toggle">{heading}</h3>
        )}
        {folder && (
          <DropdownMenu>
            <DropdownMenuTrigger
              className="sb-icon"
              aria-label={t("editFolder", { name: group.label })}
              title={t("editFolder", { name: group.label })}
            >
              <Ellipsis />
            </DropdownMenuTrigger>
            <DropdownMenuContent className="sb-editor-menu" align="end" collisionPadding={10}>
              <DropdownMenuItem onSelect={() => rename(group.id)}>
                <Pencil />
                {t("rename")}
              </DropdownMenuItem>
              <ReorderOptions
                index={group.folderIndex}
                count={count}
                move={(i) => change(moveFolder(layout, group.id, i))}
              />
              {custom && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onSelect={() => remove(group.id)}>
                    <Trash2 />
                    {t("remove")}
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      {open && group.items.length === 0 && <p className="sb-empty">{t(pinned ? "emptyPins" : "emptyFolder")}</p>}
    </div>
  );
}

export function SidebarBoard(props: BoardProps) {
  const { layout, expanded, change } = props;
  const { base } = useSidebarLayout();
  const t = useTranslations("sidebarEditor");
  const nameOf = useSectionName();
  const pages = new Map(base.flatMap((section) => section.items.map((item) => [item.id, item] as const)));
  const pinned = new Set(layout.pins);
  const plain = base.filter((section) => !section.icon).length;
  const groups: Group[] = [
    { id: "pinned", label: t("pinned"), icon: Pin, items: layout.pins, folderIndex: -1 },
    ...layout.groups.map((group, index) => {
      const builtIn = base.find((section) => section.id === group.id);
      return {
        id: group.id,
        label: nameOf(group),
        icon: builtIn ? (builtIn.icon ?? LayoutGrid) : Folder,
        items: group.items.filter((id) => !pinned.has(id)),
        folderIndex: index < plain ? -1 : index - plain,
      };
    }),
  ];
  const [dragging, setDragging] = useState<Place | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor),
  );
  function dropped({ active, over }: DragEndEvent) {
    setDragging(null);
    if (!over || active.id === over.id) return;
    const source = active.data.current as Place;
    const target = over.data.current as Place;
    if (source.page) {
      change(movePage(layout, source.page, target.group.id, target.page ? target.index : undefined));
    } else if (target.group.folderIndex !== -1) {
      change(moveFolder(layout, source.group.id, target.group.folderIndex));
    }
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={(args) => (args.pointerCoordinates ? pointerWithin(args) : closestCenter(args))}
      onDragStart={({ active }) => setDragging(active.data.current as Place)}
      onDragEnd={dropped}
      onDragCancel={() => setDragging(null)}
    >
      {groups.map((group) => {
        const open = group.folderIndex === -1 || expanded.includes(group.id);
        const kind = group.folderIndex === -1 ? "main" : "folder";
        return (
          <section
            className="sb-editor-group"
            key={group.id}
            data-folder-id={group.id}
            data-kind={group.id === "pinned" ? "pinned" : kind}
            aria-label={group.label}
          >
            <GroupHeading {...props} group={group} open={open} count={layout.groups.length - plain} />
            {open &&
              group.items.map((id, index) => {
                const item = pages.get(id);
                return item ? (
                  <EditorRow
                    key={id}
                    item={item}
                    group={group}
                    index={index}
                    groups={groups}
                    layout={layout}
                    change={change}
                  />
                ) : null;
              })}
          </section>
        );
      })}
      <DragOverlay dropAnimation={null}>
        {dragging && (
          <div className="sb-preview">
            <GripVertical />
            {dragging.label}
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}
