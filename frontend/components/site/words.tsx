import { Fragment, type CSSProperties } from "react";

/** A text whose words can move one after the other, see `app/styles/motion.css`. Readers and search engines see normal text. */
export function Words({ text }: { text: string }) {
  return text.split(" ").map((word, i) => (
    <Fragment key={i}>
      {i > 0 && " "}
      <span className="word" style={{ "--w": i } as CSSProperties}>
        {word}
      </span>
    </Fragment>
  ));
}
