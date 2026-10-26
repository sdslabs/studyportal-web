import {
  useState,
  useRef,
  useEffect,
  useLayoutEffect,
  useMemo,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

export interface SPSelectOption {
  value: string;
  label: string;
  sublabel?: string;
  disabled?: boolean;
}

export interface SPSelectProps {
  id?: string;
  "aria-label"?: string;
  name?: string;
  value: string;
  options: SPSelectOption[];
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  variant?: "filter" | "form";
  error?: string | null;
  searchable?: boolean;
  onChange: (value: string) => void;
}

export function SPSelect({
  id,
  "aria-label": ariaLabel,
  name,
  value,
  options,
  placeholder = "Select...",
  disabled = false,
  className = "",
  variant = "filter",
  error,
  searchable = false,
  onChange,
}: SPSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [focusedIndex, setFocusedIndex] = useState(-1);

  const triggerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const hiddenSelectRef = useRef<HTMLSelectElement>(null);

  const [menuCoords, setMenuCoords] = useState<{
    top: number;
    left: number;
    width: number;
    placement: "bottom" | "top";
  }>({
    top: 0,
    left: 0,
    width: 0,
    placement: "bottom",
  });

  // Selected option lookup
  const selectedOption = useMemo(
    () => options.find((o) => o.value === value),
    [options, value],
  );

  // Filtered options based on search query typed in the same box
  const filteredOptions = useMemo(() => {
    if (!searchable || !searchQuery.trim()) return options;
    const q = searchQuery.toLowerCase().trim();
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.sublabel && o.sublabel.toLowerCase().includes(q)),
    );
  }, [options, searchQuery, searchable]);

  // Dynamically position the floating menu relative to the trigger box
  useLayoutEffect(() => {
    if (!isOpen) return;

    const updateCoords = () => {
      const trigger = triggerRef.current;
      if (!trigger) return;

      const rect = trigger.getBoundingClientRect();
      const menuHeight = menuRef.current?.offsetHeight || 240;
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;

      let placement: "bottom" | "top" = "bottom";
      let top = rect.bottom + 4;

      // Flip above if there isn't enough space below but more space above
      if (spaceBelow < menuHeight + 10 && spaceAbove > spaceBelow) {
        placement = "top";
        top = Math.max(8, rect.top - menuHeight - 4);
      }

      // Minimum width matches trigger, at least 180px for filter variant
      const width = Math.max(rect.width, variant === "filter" ? 180 : rect.width);
      let left = rect.left;
      if (left + width > window.innerWidth - 12) {
        left = Math.max(12, window.innerWidth - width - 12);
      }

      setMenuCoords({
        top,
        left,
        width,
        placement,
      });
    };

    updateCoords();

    window.addEventListener("scroll", updateCoords, { capture: true, passive: true });
    window.addEventListener("resize", updateCoords, { passive: true });

    return () => {
      window.removeEventListener("scroll", updateCoords, { capture: true });
      window.removeEventListener("resize", updateCoords);
    };
  }, [isOpen, filteredOptions.length, variant]);

  // Click outside to close
  useEffect(() => {
    if (!isOpen) return;

    const handleMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setIsOpen(false);
      setSearchQuery("");
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false);
        setSearchQuery("");
        inputRef.current?.blur();
      }
    };

    document.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const handleSelect = (val: string) => {
    onChange(val);
    setIsOpen(false);
    setSearchQuery("");
  };

  const handleBoxClick = () => {
    if (disabled) return;
    if (!isOpen) {
      setIsOpen(true);
      if (searchable) {
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    } else if (!searchable) {
      setIsOpen(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;

    if (!isOpen) {
      if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        setIsOpen(true);
        if (searchable) {
          inputRef.current?.focus();
        }
      }
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setFocusedIndex((prev) =>
        prev < filteredOptions.length - 1 ? prev + 1 : 0,
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setFocusedIndex((prev) =>
        prev > 0 ? prev - 1 : filteredOptions.length - 1,
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (focusedIndex >= 0 && focusedIndex < filteredOptions.length) {
        const opt = filteredOptions[focusedIndex];
        if (opt && !opt.disabled) {
          handleSelect(opt.value);
        }
      } else if (filteredOptions.length === 1 && filteredOptions[0] && !filteredOptions[0].disabled) {
        handleSelect(filteredOptions[0].value);
      }
    } else if (e.key === "Tab") {
      setIsOpen(false);
      setSearchQuery("");
    } else if (!searchable && e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
      // Typeahead for non-searchable dropdowns
      const char = e.key.toLowerCase();
      const matchIdx = options.findIndex((o) =>
        o.label.toLowerCase().startsWith(char),
      );
      if (matchIdx >= 0) {
        setFocusedIndex(matchIdx);
      }
    }
  };

  // Determine what text to display in the box
  const isPlaceholder = !selectedOption;
  const currentLabel = selectedOption?.label || "";
  const inputValue = isOpen && searchable ? searchQuery : currentLabel;

  return (
    <div
      className={`sp-themed-select-root sp-select-variant-${variant} ${className}${
        disabled ? " disabled" : ""
      }${isOpen ? " open" : ""}${error ? " error" : ""}`}
    >
      {/* Hidden native select for 100% automated test, screen reader, and form compatibility */}
      <select
        ref={hiddenSelectRef}
        id={id}
        name={name}
        aria-label={ariaLabel}
        value={value}
        disabled={disabled}
        tabIndex={-1}
        className="sp-sr-select"
        onChange={(e) => onChange(e.target.value)}
      >
        {!selectedOption && <option value="">{placeholder}</option>}
        {options.map((opt) => (
          <option key={opt.value} value={opt.value} disabled={opt.disabled}>
            {opt.label}
          </option>
        ))}
      </select>

      {/* Same Box Trigger: functions as both display and direct typing search box */}
      <div
        ref={triggerRef}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-disabled={disabled}
        tabIndex={searchable ? -1 : 0}
        className={`sp-themed-select-trigger${isPlaceholder && !searchQuery ? " is-placeholder" : ""}`}
        onClick={handleBoxClick}
        onKeyDown={handleKeyDown}
      >
        {searchable ? (
          <input
            ref={inputRef}
            type="text"
            disabled={disabled}
            className="sp-themed-select-input"
            value={inputValue}
            placeholder={placeholder}
            autoComplete="off"
            onChange={(e) => {
              if (!isOpen) setIsOpen(true);
              setSearchQuery(e.target.value);
              setFocusedIndex(0);
            }}
            onFocus={() => {
              if (!isOpen) setIsOpen(true);
            }}
            onClick={(e) => {
              e.stopPropagation();
              if (!isOpen) setIsOpen(true);
            }}
            onKeyDown={handleKeyDown}
          />
        ) : (
          <span className="sp-themed-select-label" title={currentLabel || placeholder}>
            {currentLabel || placeholder}
          </span>
        )}

        <button
          type="button"
          tabIndex={-1}
          aria-label={isOpen ? "Close dropdown" : "Open dropdown"}
          className={`sp-themed-select-chevron${isOpen ? " rotated" : ""}`}
          onClick={(e) => {
            e.stopPropagation();
            if (disabled) return;
            setIsOpen((prev) => !prev);
            if (!isOpen && searchable) {
              inputRef.current?.focus();
            }
          }}
        >
          <svg width={14} height={14} viewBox="0 0 24 24" fill="currentColor">
            <path d="M7 10l5 5 5-5z" />
          </svg>
        </button>
      </div>

      {/* Floating Menu via Portal - Pure list of options with NO separate search box inside */}
      {isOpen &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            tabIndex={-1}
            className={`sp-themed-select-menu sp-themed-select-menu-${variant} ${menuCoords.placement}`}
            style={{
              top: `${menuCoords.top}px`,
              left: `${menuCoords.left}px`,
              minWidth: `${menuCoords.width}px`,
            }}
            onKeyDown={handleKeyDown}
          >
            <div className="sp-themed-select-options-list">
              {filteredOptions.length === 0 ? (
                <div className="sp-themed-select-empty">No matches found</div>
              ) : (
                filteredOptions.map((opt, idx) => {
                  const isSelected = opt.value === value;
                  const isFocused = idx === focusedIndex;
                  return (
                    <div
                      key={opt.value}
                      role="option"
                      aria-selected={isSelected}
                      className={`sp-themed-select-option${
                        isSelected ? " selected" : ""
                      }${isFocused ? " focused" : ""}${
                        opt.disabled ? " disabled" : ""
                      }`}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!opt.disabled) handleSelect(opt.value);
                      }}
                      onMouseEnter={() => setFocusedIndex(idx)}
                    >
                      <div className="sp-themed-select-option-text">
                        <span className="sp-themed-select-option-label">
                          {opt.label}
                        </span>
                        {opt.sublabel && (
                          <span className="sp-themed-select-option-sublabel">
                            {opt.sublabel}
                          </span>
                        )}
                      </div>
                      {isSelected && (
                        <svg
                          className="sp-themed-select-check"
                          width={14}
                          height={14}
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={2.6}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
