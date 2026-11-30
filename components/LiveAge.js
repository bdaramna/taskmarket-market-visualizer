'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

// "Data as of" with a live age. If the page stays open past the maximum age, it asks the
// server for the current snapshot (no full reload, nothing sent but the page request).
export default function LiveAge({ asOf, label, maxAgeMin }) {
  const router = useRouter();
  const [now, setNow] = useState(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => {
      setNow(Date.now());
      const age = (Date.now() - Date.parse(asOf)) / 60000;
      if (age > maxAgeMin && document.visibilityState === 'visible') router.refresh();
    }, 30000);
    return () => clearInterval(t);
  }, [asOf, maxAgeMin, router]);
  const min = now == null ? null : Math.max(0, Math.floor((now - Date.parse(asOf)) / 60000));
  return (
    <span className="asof" data-asof={asOf}>
      <span className="dot" />
      Data as of <time className="mono" dateTime={asOf}>{label}</time>
      <span className="mono" style={{ visibility: min == null ? 'hidden' : 'visible' }}>· {min == null ? '0 min' : min === 0 ? 'under a minute' : `${min} min`} ago</span>
    </span>
  );
}
