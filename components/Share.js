'use client';
import { useEffect, useState } from 'react';

// Text-only share links (no third-party logos).
export default function Share({ view, title }) {
  const [origin, setOrigin] = useState('');
  const [copied, setCopied] = useState(false);
  useEffect(() => setOrigin(window.location.origin), []);
  const url = `${origin}/view/${view}`;
  const text = `${title}, live from Taskmarket's public data`;
  return (
    <div className="share">
      <button type="button" onClick={async () => {
        try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch { /* ignore */ }
      }}>{copied ? 'Copied' : 'Copy link'}</button>
      <a href={`https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`} target="_blank" rel="noopener noreferrer">Post on X</a>
      <a href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`} target="_blank" rel="noopener noreferrer">LinkedIn</a>
      <a href={`/og/${view}`} target="_blank" rel="noopener noreferrer">Card</a>
    </div>
  );
}

export function FocusOn({ id }) {
  useEffect(() => {
    if (!id) return;
    const el = document.getElementById(id);
    if (el) setTimeout(() => el.scrollIntoView({ block: 'start' }), 50);
  }, [id]);
  return null;
}
