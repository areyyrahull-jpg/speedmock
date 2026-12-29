// src/services/media.jsx
// ────────────────────────────────────────────────────────────────
// ImageKit support for questions & options (practice, PYQ/test screen, bookmarks).
//
// HOW CONTENT IS STORED
//   Nothing changes in the database. Wherever a question or an option is TEXT you can
//   paste an image instead:
//       option_a      = https://ik.imagekit.io/<your_id>/options/q12-a.png
//       question_text = Which figure completes the series?  https://ik.imagekit.io/<id>/q/q12.png
//   (text + image in the same field also works; the URL is split out and shown as a picture.)
//   Hindi columns (…_hi) work the same way.  A path like /options/q12-a.png also works when
//   VITE_IMAGEKIT_URL is set.
//
// ENV (.env):  VITE_IMAGEKIT_URL=https://ik.imagekit.io/<your_id>
// ────────────────────────────────────────────────────────────────
import { useState, useEffect, useRef } from "react";
import "./media.css";

const IK_BASE = String(import.meta.env?.VITE_IMAGEKIT_URL || "").replace(/\/+$/, "");
const IMG_EXT = /\.(png|jpe?g|webp|gif|avif|svg)(\?[^\s]*)?$/i;
const MD_IMG  = /!\[[^\]]*\]\(([^)\s]+)\)/;          // ![alt](url)
const URL_TOK = /https?:\/\/[^\s"'<>)]+/gi;

const isImageUrl = (u) => /imagekit\.io/i.test(u) || IMG_EXT.test(u);

/** Split a stored value into { text, image }.  image is null when there is none. */
export function parseMedia(value) {
  const s = String(value ?? "").trim();
  if (!s) return { text: "", image: null };

  const md = s.match(MD_IMG);
  if (md) return { text: s.replace(md[0], "").trim(), image: md[1] };

  const urls = s.match(URL_TOK);
  if (urls) {
    const hit = urls.find(isImageUrl);
    if (hit) return { text: s.replace(hit, "").replace(/\s{2,}/g, " ").trim(), image: hit };
  }

  // bare path such as "options/q1-a.png" (only when an ImageKit base is configured)
  if (IK_BASE && !/\s/.test(s) && IMG_EXT.test(s)) {
    return { text: "", image: `${IK_BASE}/${s.replace(/^\/+/, "")}` };
  }
  return { text: s, image: null };
}

/** Add ImageKit transformations: resized to the size it is shown at, auto quality + format. */
export function ikUrl(src, { w, q = 80 } = {}) {
  if (!src) return "";
  let url = src;
  if (!/^https?:\/\//i.test(url)) url = IK_BASE ? `${IK_BASE}/${url.replace(/^\/+/, "")}` : url;
  const isIk = /imagekit\.io/i.test(url) || (IK_BASE && url.startsWith(IK_BASE));
  if (!isIk || /[?&]tr=|\/tr:/.test(url)) return url;
  const dpr = typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 2) : 1;
  const tr = [w ? `w-${Math.round(w * dpr)}` : null, "c-at_max", `q-${q}`, "f-auto"].filter(Boolean).join(",");
  return `${url}${url.includes("?") ? "&" : "?"}tr=${tr}`;
}

/** Warm the cache so the next question's pictures are already there. */
export function preloadMedia(values, w = 900) {
  (values || []).forEach((v) => {
    const { image } = parseMedia(v);
    if (image) { const i = new Image(); i.decoding = "async"; i.src = ikUrl(image, { w }); }
  });
}

/**
 * A picture that always fits: never wider than its box, never taller than the CSS cap
 * (.pq-media-q / .pq-media-o), aspect ratio kept (object-fit: contain), no layout jump.
 * kind: "q" (question, tap to zoom) | "o" (option, no zoom — the tap selects the option)
 */
export function MediaImg({ src, kind = "q", alt = "", onLoad }) {
  const [state, setState] = useState("loading"); // loading | ok | error
  const [zoom, setZoom] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const imgRef = useRef(null);
  const url = ikUrl(src, { w: kind === "q" ? 900 : 480 });

  useEffect(() => { setState("loading"); }, [url, attempt]);
  // cached images can finish before React attaches onLoad
  useEffect(() => {
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) { setState("ok"); onLoad?.(); }
  }, [url]); // eslint-disable-line

  if (!src) return null;
  if (state === "error") {
    return (
      <span className={`pq-media-err pq-media-err-${kind}`} role="img" aria-label="Image failed to load">
        ⚠ Image unavailable
        <span
          role="button" tabIndex={0}
          onClick={(e) => { e.stopPropagation(); setAttempt((a) => a + 1); setState("loading"); }}
          onKeyDown={(e) => { if (e.key === "Enter") { e.stopPropagation(); setAttempt((a) => a + 1); } }}
        > ↻ retry</span>
      </span>
    );
  }
  return (
    <>
      <span className={`pq-media-wrap pq-media-wrap-${kind}${state === "loading" ? " is-loading" : ""}`}>
        <img
          key={attempt}
          ref={imgRef}
          className={`pq-media pq-media-${kind}`}
          src={url}
          alt={alt || (kind === "q" ? "Question figure" : "Option figure")}
          decoding="async"
          draggable={false}
          onLoad={() => { setState("ok"); onLoad?.(); }}
          onError={() => setState("error")}
          onClick={kind === "q" ? (e) => { e.stopPropagation(); setZoom(true); } : undefined}
          style={kind === "q" ? { cursor: "zoom-in" } : undefined}
        />
      </span>
      {zoom && (
        <div className="pq-lightbox" onClick={() => setZoom(false)} role="dialog" aria-modal="true">
          <img src={ikUrl(src, { w: 1600 })} alt="" onClick={(e) => e.stopPropagation()} />
          <button type="button" className="pq-lightbox-close" onClick={() => setZoom(false)} aria-label="Close">✕</button>
        </div>
      )}
    </>
  );
}
