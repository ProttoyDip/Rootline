import type { CSSProperties } from "react";

/**
 * Words rise into place once (globals.css .pull-up), only under html.motion-ok. The server renders the finished
 * text, so it is readable with no JavaScript. Split by word, never by letter: letters would break Bangla and
 * Arabic shaping.
 */
export function WordsPullUp({ text, delay = 0 }: { text: string; delay?: number }) {
  return (
    <span className="pull-up">
      {text.split(" ").map((word, i) => (
        <span key={i}>
          <span style={{ "--d": `${delay + i * 80}ms` } as CSSProperties}>{word}</span>{" "}
        </span>
      ))}
    </span>
  );
}
