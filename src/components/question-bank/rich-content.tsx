"use client";

import Image from "next/image";
import katex from "katex";
import { Fragment } from "react";
import type { ContentBlock } from "@/lib/question-bank/content";
import { parseInlineMath } from "@/lib/question-bank/inline-math";

export function RichContent({ blocks }: { blocks: ContentBlock[] }) {
  return (
    <div className="text-foreground space-y-4 text-[0.98rem] leading-7">
      {blocks.map((block, index) => {
        switch (block.type) {
          case "paragraph":
            return (
              <p className="whitespace-pre-wrap" key={index}>
                <InlineRichText text={block.text} />
              </p>
            );
          case "math":
            return (
              <MathBlock
                display={block.display ?? true}
                key={index}
                latex={block.latex}
              />
            );
          case "image":
            return (
              <figure
                className="border-border bg-surface-raised my-5 overflow-hidden rounded-2xl border p-3 sm:p-5"
                key={index}
              >
                <Image
                  alt={block.alt}
                  className="mx-auto h-auto max-h-[34rem] w-auto max-w-full object-contain"
                  height={block.height}
                  src={block.src}
                  unoptimized
                  width={block.width}
                />
                {block.caption ? (
                  <figcaption className="text-muted mt-3 text-center text-sm">
                    {block.caption}
                  </figcaption>
                ) : null}
              </figure>
            );
          case "list": {
            const List = block.ordered ? "ol" : "ul";
            return (
              <List
                className={`space-y-2 pl-6 ${block.ordered ? "list-decimal" : "list-disc"}`}
                key={index}
              >
                {block.items.map((item, itemIndex) => (
                  <li key={`${index}-${itemIndex}`}>
                    <InlineRichText text={item} />
                  </li>
                ))}
              </List>
            );
          }
          case "table":
            return (
              <div
                className="border-border overflow-x-auto rounded-xl border"
                key={index}
                tabIndex={0}
              >
                <table className="w-full min-w-max border-collapse text-left text-sm">
                  <thead className="bg-surface-raised">
                    <tr>
                      {block.headers.map((header, headerIndex) => (
                        <th
                          className="border-border border-b px-4 py-3 font-semibold"
                          key={headerIndex}
                          scope="col"
                        >
                          <InlineRichText text={header} />
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.map((row, rowIndex) => (
                      <tr className="odd:bg-surface" key={rowIndex}>
                        {row.map((cell, cellIndex) => (
                          <td
                            className="border-border border-b px-4 py-3 last:border-b-0"
                            key={cellIndex}
                          >
                            <InlineRichText text={cell} />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
        }
      })}
    </div>
  );
}

function InlineRichText({ text }: { text: string }) {
  const segments = parseInlineMath(text);
  return (
    <>
      {segments.map((segment, index) =>
        segment.type === "text" ? (
          <Fragment key={index}>{segment.value}</Fragment>
        ) : (
          <MathBlock
            display={segment.display}
            key={index}
            latex={segment.value}
          />
        ),
      )}
    </>
  );
}

function MathBlock({ latex, display }: { latex: string; display: boolean }) {
  const markup = katex.renderToString(latex, {
    displayMode: display,
    output: "htmlAndMathml",
    strict: "warn",
    throwOnError: false,
    trust: false,
  });

  return (
    <span
      className={
        display ? "my-4 block overflow-x-auto py-1 text-center" : "inline"
      }
      dangerouslySetInnerHTML={{ __html: markup }}
      role="math"
    />
  );
}
