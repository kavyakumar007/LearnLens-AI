import Markdown from "react-markdown";
import gfm from "remark-gfm";
import math from "remark-math";
import katex from "rehype-katex";
import "katex/dist/katex.min.css";
import highlight from "rehype-highlight";
export default function Answer({ text }: { text: string }) {
  return (
    <Markdown
      remarkPlugins={[gfm, math]}
      rehypePlugins={[katex, highlight]}
      components={{
        img: () => null,
        a: ({ children }) => <span>{children}</span>,
      }}
    >
      {text}
    </Markdown>
  );
}
