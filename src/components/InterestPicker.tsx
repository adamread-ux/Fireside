import { useMemo, useState } from "react";
import { INTEREST_CATEGORIES, INTEREST_MAX, INTEREST_MIN, POPULAR_INTERESTS } from "../../shared/interests";

export function InterestPicker({
  selected,
  onChange,
}: {
  selected: string[];
  onChange: (next: string[]) => void;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(INTEREST_CATEGORIES[0]?.id ?? "");
  const searching = query.trim().length > 0;
  const needle = query.trim().toLowerCase();

  const results = useMemo(() => {
    if (!searching) return [];
    const seen = new Set<string>();
    const found: { item: string; category: string }[] = [];
    for (const category of INTEREST_CATEGORIES) {
      for (const item of category.items) {
        if (seen.has(item) || !item.toLowerCase().includes(needle)) continue;
        seen.add(item);
        found.push({ item, category: category.label });
      }
    }
    return found;
  }, [needle, searching]);

  function toggle(item: string) {
    if (selected.includes(item)) {
      onChange(selected.filter((current) => current !== item));
      return;
    }
    if (selected.length >= INTEREST_MAX) return;
    onChange([...selected, item]);
  }

  const savedOnly = selected.filter((item) => !INTEREST_CATEGORIES.some((category) => category.items.includes(item)));
  const stillNeeded = Math.max(0, INTEREST_MIN - selected.length);

  return (
    <div className="interest-picker" data-testid="interest-picker">
      <p className="help">
        Pick {INTEREST_MIN} to {INTEREST_MAX}. Five is enough for a good profile. We’ll introduce you to people who share at least three, unless you change that later.
      </p>
      <p className="label" data-testid="interest-count">
        {selected.length} of {INTEREST_MAX} chosen{stillNeeded > 0 ? `. ${stillNeeded} more would help` : ""}
      </p>
      <div className="towns" aria-label="Selected interests">
        {selected.map((item) => (
          <InterestChip key={item} item={item} selected onToggle={toggle} remove />
        ))}
      </div>
      <label className="field">
        <span>Search interests</span>
        <input value={query} onChange={(event) => setQuery(event.target.value)} type="search" placeholder="Try cricket, coast, cooking" data-testid="interest-search" />
      </label>
      {!searching && (
        <>
          <p className="label">Popular</p>
          <div className="towns">
            {POPULAR_INTERESTS.map((item) => (
              <InterestChip key={item} item={item} selected={selected.includes(item)} onToggle={toggle} disabled={!selected.includes(item) && selected.length >= INTEREST_MAX} />
            ))}
          </div>
          <div className="category-tabs" role="tablist" aria-label="Interest categories">
            {INTEREST_CATEGORIES.map((category) => (
              <button
                type="button"
                key={category.id}
                role="tab"
                aria-selected={open === category.id}
                className={open === category.id ? "chip press on" : "chip press"}
                onClick={() => setOpen(category.id)}
              >
                {category.label}
              </button>
            ))}
          </div>
          {INTEREST_CATEGORIES.filter((category) => category.id === open).map((category) => (
            <div key={category.id} className="towns" role="tabpanel">
              {category.items.map((item) => (
                <InterestChip key={item} item={item} selected={selected.includes(item)} onToggle={toggle} disabled={!selected.includes(item) && selected.length >= INTEREST_MAX} />
              ))}
            </div>
          ))}
        </>
      )}
      {searching && (
        <div className="towns">
          {results.length === 0 && <p className="help">Nothing matches that. Try a simpler word, like walking or music.</p>}
          {results.map((result) => (
            <InterestChip key={result.item} item={result.item} selected={selected.includes(result.item)} onToggle={toggle} disabled={!selected.includes(result.item) && selected.length >= INTEREST_MAX} />
          ))}
        </div>
      )}
      {savedOnly.length > 0 && <p className="help">Kept from your profile: {savedOnly.join(", ")}.</p>}
    </div>
  );
}

function InterestChip({
  item,
  selected,
  onToggle,
  disabled = false,
  remove = false,
}: {
  item: string;
  selected: boolean;
  onToggle: (item: string) => void;
  disabled?: boolean;
  remove?: boolean;
}) {
  return (
    <button type="button" className={selected ? "chip press on" : "chip press"} aria-pressed={selected} disabled={disabled} onClick={() => onToggle(item)}>
      {selected && (
        <span className="tick" aria-hidden="true">
          ✓
        </span>
      )}
      {item}
      {remove && <span className="sr">Remove</span>}
    </button>
  );
}
