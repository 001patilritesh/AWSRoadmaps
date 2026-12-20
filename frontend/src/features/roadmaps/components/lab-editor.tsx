"use client";

import {
  BoldIcon,
  EraserIcon,
  HighlighterIcon,
  ImagePlusIcon,
  PencilIcon,
  PencilOffIcon,
  RotateCcwIcon,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type MouseEvent,
} from "react";
import { toast } from "sonner";

import { cn } from "cn";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/lib/http";
import { useQuery } from "@/lib/use-query";

import { getLabNote, resetLabNote, saveLabNote } from "../api";
import { highlightRange, removeHighlights } from "../labs/highlight";
import { imageToDataUrl } from "../labs/image";
import { sanitizeLabHtml } from "../labs/sanitize";
import type { Lab } from "../labs/schema";

import { LabGuide } from "./lab-guide";

type LabEditorProps = { serviceId: string; lab: Lab };
type SaveState = "idle" | "pending" | "saved" | "error";

/** Edits are saved this long after the last change, so typing doesn't send a request per key. */
const SAVE_DELAY_MS = 800;

const SAVE_LABELS: Record<SaveState, string> = {
  idle: "",
  pending: "Saving…",
  saved: "Saved to your account",
  error: "Couldn't save",
};

/**
 * The lab as the signed-in user's own copy: they can highlight, edit text and add images, and
 * every change is saved to their account (roadmaps service, lab notes). Without a copy the original
 * guide shows; "Reset" goes back to it. The page is plain HTML React doesn't manage after the first
 * fill, so the browser's editing never fights React's rendering.
 */
export function LabEditor({ serviceId, lab }: LabEditorProps) {
  const templateRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const saveTimer = useRef<number | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [hasOwnCopy, setHasOwnCopy] = useState(false);
  const [isResetOpen, setIsResetOpen] = useState(false);

  const load = useCallback((signal: AbortSignal) => getLabNote(serviceId, signal), [serviceId]);
  const note = useQuery(load);
  const isReady = !note.isStale && !note.error;

  // Fill the page once we know whether the user has their own copy.
  useEffect(() => {
    const page = pageRef.current;
    const template = templateRef.current;
    if (!page || !template || note.isStale) return;
    page.innerHTML = sanitizeLabHtml(note.data?.content ?? template.innerHTML);
    setHasOwnCopy(note.data != null);
  }, [note.data, note.isStale, note.error]);

  const save = useCallback(
    async (page: HTMLElement) => {
      if (saveTimer.current !== null) window.clearTimeout(saveTimer.current);
      saveTimer.current = null;
      try {
        await saveLabNote(serviceId, sanitizeLabHtml(page.innerHTML));
        setSaveState("saved");
        setHasOwnCopy(true);
      } catch (err) {
        setSaveState("error");
        toast.error(`Your change wasn't saved: ${errorMessage(err)}`);
      }
    },
    [serviceId],
  );

  const scheduleSave = useCallback(() => {
    const page = pageRef.current;
    if (!page) return;
    setSaveState("pending");
    if (saveTimer.current !== null) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => void save(page), SAVE_DELAY_MS);
  }, [save]);

  // Closing the drawer (or switching service) saves what is still waiting.
  useEffect(() => {
    const page = pageRef.current;
    return () => {
      if (page && saveTimer.current !== null) void save(page);
    };
  }, [save]);

  function selectionInPage(): Range | null {
    const selection = window.getSelection();
    const page = pageRef.current;
    if (!page || !selection || selection.rangeCount === 0) return null;
    const range = selection.getRangeAt(0);
    return page.contains(range.commonAncestorContainer) ? range : null;
  }

  function highlight() {
    const range = selectionInPage();
    if (!range || range.collapsed || !pageRef.current) {
      toast.info("Select some text in the lab first.");
      return;
    }
    if (highlightRange(range, pageRef.current).length > 0) scheduleSave();
    window.getSelection()?.removeAllRanges();
  }

  function unhighlight() {
    const range = selectionInPage();
    if (!range || !pageRef.current) {
      toast.info("Select highlighted text to remove its highlight.");
      return;
    }
    if (removeHighlights(range, pageRef.current) > 0) scheduleSave();
  }

  function bold() {
    // execCommand is deprecated but still the only way to get the browser's own bold + undo.
    document.execCommand("bold");
    scheduleSave();
  }

  async function addImage(file: File) {
    const page = pageRef.current;
    if (!page) return;
    try {
      const figure = document.createElement("figure");
      figure.className = "my-3";
      const img = document.createElement("img");
      img.src = await imageToDataUrl(file);
      img.alt = file.name || "Image you added";
      img.className = "max-w-full rounded-lg border";
      figure.append(img);
      insertBlock(page, figure, selectionInPage());
      scheduleSave();
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't add the image."));
    }
  }

  function onPaste(event: ClipboardEvent<HTMLDivElement>) {
    if (!isEditing) return;
    event.preventDefault();
    const image = [...event.clipboardData.files].find((f) => f.type.startsWith("image/"));
    if (image) {
      void addImage(image);
      return;
    }
    // Plain text only: pasted web pages would bring their own markup and styles.
    document.execCommand("insertText", false, event.clipboardData.getData("text/plain"));
  }

  function onClick(event: MouseEvent<HTMLDivElement>) {
    const button = (event.target as Element).closest("[data-lab-copy]");
    const code = button?.closest("figure")?.querySelector("pre")?.textContent;
    if (code == null) return;
    event.preventDefault();
    navigator.clipboard.writeText(code).then(
      () => toast.success("Copied"),
      () => toast.error("Couldn't copy. Select the text and copy it yourself."),
    );
  }

  async function reset() {
    try {
      await resetLabNote(serviceId);
      if (saveTimer.current !== null) window.clearTimeout(saveTimer.current);
      saveTimer.current = null;
      note.setData(null);
      if (pageRef.current && templateRef.current) {
        pageRef.current.innerHTML = sanitizeLabHtml(templateRef.current.innerHTML);
      }
      setHasOwnCopy(false);
      setSaveState("idle");
      setIsEditing(false);
      toast.success("Back to the original lab");
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  return (
    <div className="space-y-3">
      <div
        role="toolbar"
        aria-label="Your copy of the lab"
        className="sticky -top-4 z-10 -mx-4 flex flex-wrap items-center gap-1 border-b bg-popover/90 px-4 py-2 backdrop-blur"
      >
        <Button
          size="sm"
          variant={isEditing ? "default" : "outline"}
          aria-pressed={isEditing}
          disabled={!isReady}
          onClick={() => setIsEditing((on) => !on)}
        >
          {isEditing ? <PencilOffIcon aria-hidden /> : <PencilIcon aria-hidden />}
          {isEditing ? "Done editing" : "Edit text"}
        </Button>
        <ToolButton label="Highlight selection" disabled={!isReady} onClick={highlight}>
          <HighlighterIcon aria-hidden />
        </ToolButton>
        <ToolButton label="Remove highlight" disabled={!isReady} onClick={unhighlight}>
          <EraserIcon aria-hidden />
        </ToolButton>
        <ToolButton label="Bold" disabled={!isReady || !isEditing} onClick={bold}>
          <BoldIcon aria-hidden />
        </ToolButton>
        <ToolButton
          label="Add an image"
          disabled={!isReady}
          onClick={() => fileRef.current?.click()}
        >
          <ImagePlusIcon aria-hidden />
        </ToolButton>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          aria-label="Image to add"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void addImage(file);
          }}
        />
        <ToolButton
          label="Reset to the original lab"
          disabled={!isReady || !hasOwnCopy}
          onClick={() => setIsResetOpen(true)}
        >
          <RotateCcwIcon aria-hidden />
        </ToolButton>
        <span className="ml-auto text-xs text-muted-foreground" aria-live="polite">
          {note.error ? "Your changes couldn't load" : SAVE_LABELS[saveState]}
        </span>
      </div>

      <div hidden ref={templateRef}>
        <LabGuide lab={lab} />
      </div>
      <div
        ref={pageRef}
        contentEditable={isEditing && isReady}
        suppressContentEditableWarning
        data-editing={isEditing ? "" : undefined}
        onInput={scheduleSave}
        onPaste={onPaste}
        onClick={onClick}
        className={cn(
          "rounded-lg outline-none [&_mark]:rounded-sm [&_mark]:bg-primary/25 [&_mark]:text-foreground",
          "data-editing:p-2 data-editing:ring-2 data-editing:ring-primary/40 motion-safe:transition-[padding,box-shadow]",
          !isReady && "opacity-60",
        )}
      />

      <AlertDialog open={isResetOpen} onOpenChange={setIsResetOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reset to the original lab?</AlertDialogTitle>
            <AlertDialogDescription>
              Your highlights, edits and images in this lab are deleted from your account. This
              can&apos;t be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep my copy</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                setIsResetOpen(false);
                void reset();
              }}
            >
              Reset
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

type ToolButtonProps = {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
};

/** An icon button that keeps the text selection: mousedown would otherwise clear it. */
function ToolButton({ label, disabled, onClick, children }: ToolButtonProps) {
  return (
    <Button
      size="icon-sm"
      variant="ghost"
      aria-label={label}
      title={label}
      disabled={disabled}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}

/** Puts a block (an image) after the block holding the caret, or at the end of the page. */
function insertBlock(page: HTMLElement, block: HTMLElement, range: Range | null) {
  const node = range?.endContainer;
  const element = node instanceof Element ? node : node?.parentElement;
  const anchor = element?.closest("p, li, figure, table, pre, details, h4, h3");
  if (anchor && page.contains(anchor)) {
    anchor.after(block);
  } else {
    page.append(block);
  }
}
