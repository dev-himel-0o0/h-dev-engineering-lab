import { Fragment } from "react";
import type { ReactNode } from "react";

import type { ImageSlot, ProseBlock } from "@/content/schema";

export type ProseImageRenderer = (image: ImageSlot) => ReactNode;

export interface ProseBlocksProps {
  blocks: readonly ProseBlock[];
  renderImageSlot?: ProseImageRenderer;
}

function assertNever(value: never): never {
  throw new Error(`Unsupported prose block: ${JSON.stringify(value)}`);
}

function renderBlock(block: ProseBlock, renderImageSlot?: ProseImageRenderer): ReactNode {
  switch (block.type) {
    case "paragraph":
      return <p className="max-w-measure text-base leading-relaxed text-ink">{block.text}</p>;

    case "heading":
      if (block.level === "h2") {
        return (
          <h2
            id={block.id}
            className="max-w-measure font-serif text-2xl leading-tight tracking-tight text-ink sm:text-3xl"
          >
            {block.text}
          </h2>
        );
      }

      return (
        <h3
          id={block.id}
          className="max-w-measure font-serif text-xl leading-tight tracking-tight text-ink sm:text-2xl"
        >
          {block.text}
        </h3>
      );

    case "list": {
      const List = block.ordered ? "ol" : "ul";

      return (
        <List
          className={`max-w-measure ${
            block.ordered ? "list-decimal" : "list-disc"
          } space-y-2 pl-6 text-base leading-relaxed text-ink`}
        >
          {block.items.map((item, index) => (
            <li key={`${index}-${item}`}>{item}</li>
          ))}
        </List>
      );
    }

    case "quote":
      if (block.attribution) {
        return (
          <figure className="max-w-measure">
            <blockquote className="border-l-2 border-ink pl-4">
              <p className="font-serif text-lg leading-relaxed text-ink">{block.text}</p>
            </blockquote>
            <figcaption className="mt-2 pl-4 text-sm text-muted">— {block.attribution}</figcaption>
          </figure>
        );
      }

      return (
        <blockquote className="max-w-measure border-l-2 border-ink pl-4">
          <p className="font-serif text-lg leading-relaxed text-ink">{block.text}</p>
        </blockquote>
      );

    case "figure": {
      if (!renderImageSlot) {
        throw new Error("ProseBlocks requires renderImageSlot to render a figure block.");
      }

      return (
        <figure className="max-w-measure">
          {renderImageSlot(block.image)}
          {block.caption ? (
            <figcaption className="mt-3 text-sm leading-relaxed text-muted">
              {block.caption}
            </figcaption>
          ) : null}
        </figure>
      );
    }

    default:
      return assertNever(block);
  }
}

export function ProseBlocks({ blocks, renderImageSlot }: ProseBlocksProps) {
  return (
    <div className="space-y-6">
      {blocks.map((block, index) => (
        <Fragment key={`${index}-${block.type}`}>{renderBlock(block, renderImageSlot)}</Fragment>
      ))}
    </div>
  );
}
