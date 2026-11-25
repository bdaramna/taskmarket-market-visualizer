'use client';
import { useEffect, useState, useCallback } from 'react';

// Keeps one control's value in the address bar, so a copied link opens the same view.
export function useUrlParam(key, fallback, allowed) {
  const [value, setValue] = useState(fallback);

  useEffect(() => {
    const v = new URLSearchParams(window.location.search).get(key);
    if (v && (!allowed || allowed.includes(v))) setValue(v);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  const update = useCallback((v) => {
    setValue(v);
    const url = new URL(window.location.href);
    if (v === fallback) url.searchParams.delete(key); else url.searchParams.set(key, v);
    window.history.replaceState(null, '', url);
  }, [key, fallback]);

  return [value, update];
}

export function Seg({ options, value, onChange, label }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
