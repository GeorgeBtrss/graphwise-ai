const presets = [
  ["Sky", "#38bdf8"],
  ["Blue", "#608bff"],
  ["Violet", "#a78bfa"],
  ["Pink", "#f472b6"],
  ["Red", "#fb7185"],
  ["Orange", "#fb923c"],
  ["Amber", "#fbbf24"],
  ["Lime", "#a3e635"],
  ["Green", "#34d399"],
  ["Teal", "#2dd4bf"],
  ["Cyan", "#67e8f9"],
  ["Slate", "#94a3b8"],
] as const;

export function LabelColorPicker({
  color,
  onChange,
}: {
  color: string;
  onChange: (value: string) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-2">Label colour</legend>
      <div className="grid grid-cols-6 gap-1">
        {presets.map(([name, value]) => (
          <button
            key={value}
            type="button"
            title={name}
            aria-label={name}
            aria-pressed={color === value}
            className="swatch"
            onClick={() => onChange(value)}
          >
            <span style={{ backgroundColor: value }}>
              {color === value ? "✓" : ""}
            </span>
          </button>
        ))}
      </div>
      <label className="mt-3 flex items-center gap-3">
        <input
          aria-label="Custom colour"
          type="color"
          value={color}
          onChange={(e) => onChange(e.target.value)}
        />
        Custom colour{" "}
        <code className="ml-auto text-sm">{color.toUpperCase()}</code>
      </label>
    </fieldset>
  );
}
