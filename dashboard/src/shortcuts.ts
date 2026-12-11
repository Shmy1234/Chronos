import type { ModelName } from "./data";

export type ShortcutAction =
  | { type: "toggle-play" }
  | { type: "step"; delta: -1 | 1 }
  | { type: "jump"; target: "start" | "end" }
  | { type: "select-model"; model: ModelName };

export type ShortcutInput = {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  targetTag?: string;
  isContentEditable?: boolean;
};

const EDITABLE_TAGS = new Set(["INPUT", "TEXTAREA", "SELECT"]);
const ACTIVATABLE_TAGS = new Set(["BUTTON", "A"]);

export function mapShortcut(input: ShortcutInput): ShortcutAction | null {
  if (input.ctrlKey || input.metaKey || input.altKey || input.isContentEditable)
    return null;
  const tag = (input.targetTag ?? "").toUpperCase();
  if (EDITABLE_TAGS.has(tag)) return null;
  if (input.key === " " || input.key === "Spacebar") {
    return ACTIVATABLE_TAGS.has(tag) ? null : { type: "toggle-play" };
  }
  if (input.key === "ArrowLeft") return { type: "step", delta: -1 };
  if (input.key === "ArrowRight") return { type: "step", delta: 1 };
  if (input.key === "Home") return { type: "jump", target: "start" };
  if (input.key === "End") return { type: "jump", target: "end" };
  if (input.key === "1") return { type: "select-model", model: "optimistic" };
  if (input.key === "2") return { type: "select-model", model: "realistic" };
  if (input.key === "3") return { type: "select-model", model: "pessimistic" };
  return null;
}
