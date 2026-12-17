import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";
import "./retro-select.css";

type Option<T> = {
  value: T;
  label: string;
  triggerLabel?: string;
  shortcut?: string;
  prefix?: ReactNode;
  disabled?: boolean;
};

export function RetroSelect<T extends string | number>({
  label,
  heading = label,
  options,
  value,
  onChange,
  alignRight = false,
  triggerClass = "",
  menuClass = "",
}: {
  label: string;
  heading?: string;
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  alignRight?: boolean;
  triggerClass?: string;
  menuClass?: string;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const prefix = useRef({ text: "", time: 0 });
  const pointer = useRef(false);
  const [active, setActive] = useState<T | null>(null);
  const open = active !== null;
  const activeId = open
    ? id + "-" + options.findIndex((option) => option.value === active)
    : undefined;
  const selected = options.find((option) => option.value === value);
  const available = options.filter((option) => !option.disabled);
  const initial =
    selected && !selected.disabled ? selected.value : available[0]?.value;

  function close() {
    prefix.current.text = "";
    pointer.current = false;
    setActive(null);
  }

  function choose(option: Option<T>) {
    if (option.disabled) return;
    close();
    trigger.current?.focus({ preventScroll: true });
    if (option.value !== value) onChange(option.value);
  }

  useLayoutEffect(() => {
    if (!open) return;
    const button = trigger.current!;
    const menu = popup.current!;
    function position() {
      const rect = button.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > window.innerHeight) {
        close();
        return;
      }
      const below = window.innerHeight - rect.bottom;
      menu.style.maxHeight = "";
      const above = below < menu.offsetHeight + 20 && rect.top > below;
      const left = alignRight ? rect.right - menu.offsetWidth : rect.left;
      menu.style.left =
        Math.max(
          12,
          Math.min(
            left,
            document.documentElement.clientWidth - menu.offsetWidth - 12,
          ),
        ) + "px";
      menu.style.top = above ? "auto" : rect.bottom + 8 + "px";
      menu.style.bottom = above
        ? window.innerHeight - rect.top + 8 + "px"
        : "auto";
      menu.style.maxHeight = (above ? rect.top : below) - 20 + "px";
    }
    function dismiss(event: PointerEvent) {
      if (
        !button.contains(event.target as Node) &&
        !menu.contains(event.target as Node)
      )
        close();
    }
    position();
    menu
      .querySelector('[aria-selected="true"]')
      ?.scrollIntoView({ block: "center" });
    document.addEventListener("pointerdown", dismiss);
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position);
    };
  }, [open, alignRight]);

  useLayoutEffect(() => {
    if (activeId && !pointer.current)
      document.getElementById(activeId)?.scrollIntoView({ block: "nearest" });
  }, [activeId]);

  function navigate(event: KeyboardEvent<HTMLButtonElement>) {
    if (!available.length || event.ctrlKey || event.metaKey || event.altKey)
      return;
    pointer.current = false;
    const index = available.findIndex((option) => option.value === active);
    const key = event.key;
    if (key === "Escape" && open) close();
    else if ((key === "Enter" || key === " ") && open) {
      if (available[index]) choose(available[index]);
    } else if (key === "ArrowDown" || key === "ArrowUp") {
      const next = Math.max(
        0,
        Math.min(available.length - 1, index + (key === "ArrowDown" ? 1 : -1)),
      );
      setActive(open ? available[next].value : initial);
    } else if (key === "Home" || key === "End") {
      setActive(available[key === "Home" ? 0 : available.length - 1].value);
    } else if (/^[a-z0-9]$/i.test(key)) {
      const now = Date.now();
      const text =
        (now - prefix.current.time < 650 ? prefix.current.text : "") +
        key.toLowerCase();
      prefix.current = { text, time: now };
      const match =
        available.find((option) => option.shortcut?.toLowerCase() === text) ??
        available.find((option) =>
          option.label.toLowerCase().startsWith(text),
        ) ??
        available.find((option) =>
          option.label
            .toLowerCase()
            .split(" ")
            .some((word) => word.startsWith(text)),
        );
      if (match) setActive(match.value);
    } else return;
    event.preventDefault();
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className={`retro-trigger ${triggerClass}`.trim()}
        role="combobox"
        aria-label={label}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-activedescendant={activeId}
        disabled={!available.length}
        onClick={(event) => {
          event.currentTarget.focus({ preventScroll: true });
          if (open) close();
          else setActive(initial);
        }}
        onBlur={close}
        onKeyDown={navigate}
      >
        <span>{selected?.triggerLabel ?? selected?.label ?? heading}</span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      {open &&
        createPortal(
          <div
            ref={popup}
            className={`retro-menu ${menuClass}`.trim()}
            onMouseDown={(event) => event.preventDefault()}
          >
            <div className="retro-menu-heading" aria-hidden="true">
              {heading}
            </div>
            <div id={id} role="listbox" aria-label={label}>
              {options.map((option, index) => (
                <div
                  key={option.value}
                  id={id + "-" + index}
                  role="option"
                  aria-label={option.label}
                  aria-selected={option.value === value}
                  aria-disabled={option.disabled}
                  className={
                    option.value === active ? "highlighted" : undefined
                  }
                  onMouseMove={() => {
                    if (!option.disabled && active !== option.value) {
                      pointer.current = true;
                      setActive(option.value);
                    }
                  }}
                  onClick={() => choose(option)}
                >
                  {option.prefix}
                  <span>{option.label}</span>
                  {option.disabled ? (
                    <small>No data</small>
                  ) : (
                    option.value === value && (
                      <Check size={18} strokeWidth={3} aria-hidden="true" />
                    )
                  )}
                </div>
              ))}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
