import { Minus, Plus } from "lucide-react";
export function Copies({ value, onChange, max = 999 }) {
  return (
    <div>
      <label htmlFor="copies">Copies</label>
      <div className="flex items-center border border-slate-300 rounded-lg mt-1.5">
        <button
          type="button"
          className="quiet"
          disabled={value <= 1}
          aria-label="Remove a copy"
          onClick={() => onChange(Number(value) - 1)}
        >
          <Minus size={17} />
        </button>
        <input
          className="mt-0! border-0! text-center min-h-11!"
          type="number"
          id="copies"
          required
          min="1"
          max={max}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        <button
          type="button"
          className="quiet"
          disabled={value >= max}
          aria-label="Add a copy"
          onClick={() => onChange(Number(value) + 1)}
        >
          <Plus size={17} />
        </button>
      </div>
    </div>
  );
}
export default function PrintSettings({ value, onChange, profile }) {
  const fields = value.split("/");
  function update(i, v) {
    onChange(fields.map((item, index) => (index === i ? v : item)).join("/"));
  }
  const labels = {
    DEFAULT: "Printer default",
    MONO: "Black and white",
    COLOR: "Colour",
    SIMPLEX: "One-sided",
    DUPLEX: "Two-sided",
    LETTER: "Letter",
  };
  return (
    <fieldset className="pair">
      {[
        ["Colour", "MONO", "COLOR"],
        ["Sides", "SIMPLEX", "DUPLEX"],
        ["Paper", "A4", "A3", "LETTER"],
      ].map(([label, ...items], i) => (
        <label key={label}>
          {label}
          <select value={fields[i]} onChange={(e) => update(i, e.target.value)}>
            {["DEFAULT", ...items.filter((item) => profile?.features.includes(item))].map((x) => (
              <option key={x} value={x}>
                {labels[x] || x}
              </option>
            ))}
          </select>
        </label>
      ))}
      <label>
        Pages
        <input
          required
          pattern="ALL|[1-9][0-9]{0,4}(-[1-9][0-9]{0,4})?"
          title="ALL, a page number or a range such as 1-3"
          disabled={!profile?.features.includes("RANGE")}
          value={fields[3]}
          onChange={(e) => update(3, e.target.value.toUpperCase())}
        />
        <small>{profile?.features.includes("RANGE") ? "ALL, a page or a range like 1-3" : "All pages"}</small>
      </label>
    </fieldset>
  );
}
