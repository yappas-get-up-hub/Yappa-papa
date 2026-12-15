import { MapPin } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";

import { Input } from "@/components/ui/input";
import { searchCities, type CitySuggestion } from "@/lib/city-search";
import { cn } from "@/lib/utils";

/** Wait this long after the last keystroke before searching, so each letter doesn't send a request. */
const SEARCH_DELAY_MS = 200;

/**
 * Location field that suggests cities as you type. Any text can still be
 * entered; picking a suggestion fills the field with a tidy "City, ST" label.
 */
export function CityInput({
  value,
  onChange,
  className,
  ...props
}: {
  value: string;
  onChange: (value: string) => void;
  className?: string;
  placeholder?: string;
  maxLength?: number;
  autoComplete?: string;
}) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<CitySuggestion[]>([]);
  const [active, setActive] = useState(-1);
  const cache = useRef(new Map<string, CitySuggestion[]>());

  // Search for what's been typed, after a short pause; stale requests are cancelled.
  useEffect(() => {
    const text = query.trim().toLowerCase();
    if (text.length < 2) {
      setSuggestions([]);
      return;
    }
    const cached = cache.current.get(text);
    if (cached) {
      setSuggestions(cached);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      searchCities(text, controller.signal)
        .then((results) => {
          cache.current.set(text, results);
          setSuggestions(results);
          setActive(-1);
        })
        .catch((error: unknown) => {
          if (error instanceof DOMException && error.name === "AbortError") return;
          console.error("City search failed", error);
          setSuggestions([]);
        });
    }, SEARCH_DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const pick = (city: CitySuggestion) => {
    onChange(city.label);
    setOpen(false);
    setSuggestions([]);
    setQuery("");
    setActive(-1);
  };

  const showList = open && suggestions.length > 0;

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!showList) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((index) => (index + 1) % suggestions.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((index) => (index <= 0 ? suggestions.length - 1 : index - 1));
    } else if (event.key === "Enter" && active >= 0) {
      event.preventDefault();
      const city = suggestions[active];
      if (city) pick(city);
    } else if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
    }
  };

  return (
    <div className="relative">
      <Input
        {...props}
        value={value}
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
        className={className}
        onChange={(event) => {
          onChange(event.target.value);
          setQuery(event.target.value);
          setOpen(true);
        }}
        onFocus={() => value && setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      {showList && (
        <ul
          id={listId}
          role="listbox"
          className="absolute left-0 right-0 top-full z-50 mt-1 overflow-hidden rounded-md border border-border bg-popover py-1 text-popover-foreground shadow-md"
        >
          {suggestions.map((city, index) => (
            <li
              key={city.id}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              // Pick on mousedown so the input's blur doesn't close the list first.
              onMouseDown={(event) => {
                event.preventDefault();
                pick(city);
              }}
              onMouseEnter={() => setActive(index)}
              className={cn(
                "flex cursor-pointer items-start gap-2 px-3 py-2 text-sm font-normal",
                index === active && "bg-muted",
              )}
            >
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              <span className="min-w-0">
                <span className="block font-medium">{city.label}</span>
                {city.detail && (
                  <span className="block truncate text-xs text-muted-foreground">
                    {city.detail}
                  </span>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
