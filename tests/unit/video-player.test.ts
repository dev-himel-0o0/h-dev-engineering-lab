import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { VideoPlayer } from "@/components/media/VideoPlayer";
import type { VideoPlayerProps } from "@/components/media/VideoPlayer";
import type { CaptionAsset, ImageAsset, Transcript, VideoAsset } from "@/content/schema";

function createVideoAsset(overrides: Partial<VideoAsset> = {}): VideoAsset {
  return {
    id: "sample-video",
    kind: "video",
    path: "/media/video/sample-video.mp4",
    mimeType: "video/mp4",
    width: 1920,
    height: 1080,
    durationSeconds: 90,
    source: { kind: "owner-supplied" },
    ...overrides,
  };
}

function createPosterAsset(overrides: Partial<ImageAsset> = {}): ImageAsset {
  return {
    id: "sample-poster",
    kind: "image",
    path: "/media/images/sample-poster.png",
    mimeType: "image/png",
    width: 1280,
    height: 720,
    alt: { decorative: false, alt: "Sample poster for the video player" },
    source: { kind: "owner-supplied" },
    ...overrides,
  };
}

function createCaptionAsset(overrides: Partial<CaptionAsset> = {}): CaptionAsset {
  return {
    id: "sample-captions",
    kind: "caption",
    path: "/media/captions/sample-captions-en.vtt",
    mimeType: "text/vtt",
    language: "en",
    source: { kind: "owner-supplied" },
    ...overrides,
  };
}

function createTranscript(overrides: Partial<Transcript> = {}): Transcript {
  return {
    complete: true,
    text: "A complete sample transcript used only for component tests.",
    ...overrides,
  };
}

function renderVideoPlayer(props: VideoPlayerProps): string {
  return renderToStaticMarkup(createElement(VideoPlayer, props))
    .replaceAll("playsInline=", "playsinline=")
    .replaceAll("srcLang=", "srclang=");
}

function getOpeningTag(html: string, tagName: string): string {
  const match = html.match(new RegExp(`<${tagName}\\b[^>]*>`));
  if (match === null) {
    throw new Error(`Expected a <${tagName}> element.`);
  }

  return match[0];
}

function renderWithInvalidAssetPath(kind: "video" | "poster" | "captions", path: string): string {
  const baseProps: VideoPlayerProps = {
    video: createVideoAsset(),
    poster: createPosterAsset(),
    label: "Video résumé placeholder player",
    captions: createCaptionAsset(),
    captionLabel: "English captions",
  };

  switch (kind) {
    case "video":
      return renderVideoPlayer({
        ...baseProps,
        video: { ...createVideoAsset(), path } as unknown as VideoAsset,
      });
    case "poster":
      return renderVideoPlayer({
        ...baseProps,
        poster: { ...createPosterAsset(), path } as unknown as ImageAsset,
      });
    case "captions":
      return renderVideoPlayer({
        ...baseProps,
        captions: { ...createCaptionAsset(), path } as unknown as CaptionAsset,
      });
  }
}

describe("VideoPlayer", () => {
  it("renders a native video element with a local source and poster", () => {
    const html = renderVideoPlayer({
      video: createVideoAsset(),
      poster: createPosterAsset(),
      label: "Video résumé placeholder player",
      captions: createCaptionAsset(),
      captionLabel: "English captions",
    });

    expect(html).toContain("<video");
    expect(html).toContain('<source src="/media/video/sample-video.mp4" type="video/mp4"');
    expect(html).toContain('poster="/media/images/sample-poster.png"');
    expect(html).toContain('width="1920"');
    expect(html).toContain('height="1080"');
    expect(html).not.toContain("<iframe");
    expect(html).not.toContain("<script");
    expect(html).not.toContain("<button");
  });

  it("uses native controls, plays inline, and never autoplays", () => {
    const html = renderVideoPlayer({
      video: createVideoAsset(),
      poster: createPosterAsset(),
      label: "Video résumé placeholder player",
      captions: createCaptionAsset(),
      captionLabel: "English captions",
    });

    expect(html).toMatch(/\scontrols(?:="")?(?=\s|>)/);
    expect(html).toContain("playsinline");
    expect(html).not.toContain("autoplay");
    expect(html).not.toContain("autoplay=");
  });

  it("defaults to metadata preload and supports none preload", () => {
    const baseProps: VideoPlayerProps = {
      video: createVideoAsset(),
      poster: createPosterAsset(),
      label: "Video résumé placeholder player",
      captions: createCaptionAsset(),
      captionLabel: "English captions",
    };

    expect(renderVideoPlayer(baseProps)).toContain('preload="metadata"');
    expect(renderVideoPlayer({ ...baseProps, preload: "none" })).toContain('preload="none"');
    expect(() =>
      renderVideoPlayer({
        ...baseProps,
        preload: "auto" as unknown as VideoPlayerProps["preload"],
      }),
    ).toThrow(/preload/);
  });

  it("reserves a stable aspect ratio and responsive monochrome styling", () => {
    const html = renderVideoPlayer({
      video: createVideoAsset({ width: 1280, height: 720 }),
      poster: createPosterAsset(),
      label: "Video résumé placeholder player",
      captions: createCaptionAsset(),
      captionLabel: "English captions",
      className: "my-video-player",
    });

    expect(html).toContain("my-video-player");
    expect(html).toContain("aspect-ratio:1280 / 720");
    expect(html).toContain("w-full");
    expect(html).toContain("max-w-full");
    expect(html).toContain("border-rule");
    expect(html).toContain("rounded-[var(--radius-sm)]");
    expect(html).not.toContain("gradient");
    expect(html).not.toContain("animate-");
  });

  it("renders native WebVTT caption track attributes", () => {
    const html = renderVideoPlayer({
      video: createVideoAsset(),
      poster: createPosterAsset(),
      label: "Video résumé placeholder player",
      captions: createCaptionAsset(),
      captionLabel: "English captions",
    });

    expect(html).toContain("<track");
    expect(html).toContain('kind="captions"');
    expect(html).toContain('src="/media/captions/sample-captions-en.vtt"');
    expect(html).toContain('srclang="en"');
    expect(html).toContain('label="English captions"');
  });

  it("renders a native transcript disclosure with readable, escaped content", () => {
    const html = renderVideoPlayer({
      video: createVideoAsset(),
      poster: createPosterAsset(),
      label: "Video résumé placeholder player",
      transcript: createTranscript({
        text: 'First line.\n<Second & "escaped" line>',
      }),
    });

    expect(html).toContain("<details");
    expect(html).toContain("<summary");
    expect(html).toContain(">Read transcript</summary>");
    expect(html).toContain("First line.\n&lt;Second &amp; &quot;escaped&quot; line&gt;");
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<track");
  });

  it("gives the native transcript summary a 24px-minimum target without replacing disclosure semantics", () => {
    const html = renderVideoPlayer({
      video: createVideoAsset(),
      poster: createPosterAsset(),
      label: "Video résumé placeholder player",
      transcript: createTranscript(),
    });
    const summaryTag = getOpeningTag(html, "summary");

    expect(summaryTag).toContain("min-h-6");
    expect(summaryTag).toContain("py-1");
    expect(summaryTag).not.toContain("list-none");
    expect(html).toContain("<details");
    expect(html).toContain("</details>");
    expect(html).toContain("</summary>");
    expect(html).not.toContain("<button");
  });

  it("wraps long unbroken summary and transcript text while preserving transcript whitespace", () => {
    const longSummaryLabel = `Transcript-${"summary".repeat(20)}`;
    const longTranscriptToken = `token-${"unbroken".repeat(20)}`;
    const transcriptText = `First paragraph ${longTranscriptToken}\n\nSecond paragraph\n  Indented line`;
    const html = renderVideoPlayer({
      video: createVideoAsset(),
      poster: createPosterAsset(),
      label: "Video résumé placeholder player",
      transcript: createTranscript({ text: transcriptText }),
      transcriptLabel: longSummaryLabel,
    });
    const summaryTag = getOpeningTag(html, "summary");
    const transcriptTag = getOpeningTag(html, "p");

    expect(summaryTag).toContain("[overflow-wrap:anywhere]");
    expect(transcriptTag).toContain("[overflow-wrap:anywhere]");
    expect(transcriptTag).toContain("whitespace-pre-line");
    expect(html).toContain(`>${longSummaryLabel}</summary>`);
    expect(html).toContain(transcriptText);
    expect(html).not.toContain("<button");
  });

  it("supports caption-only configuration without a transcript disclosure", () => {
    const html = renderVideoPlayer({
      video: createVideoAsset(),
      poster: createPosterAsset(),
      label: "Video résumé placeholder player",
      captions: createCaptionAsset(),
      captionLabel: "English captions",
    });

    expect(html).toContain('kind="captions"');
    expect(html).not.toContain("<details");
    expect(html).not.toContain("<summary");
  });

  it("supports transcript-only configuration with a custom disclosure label", () => {
    const html = renderVideoPlayer({
      video: createVideoAsset(),
      poster: createPosterAsset(),
      label: "Video résumé placeholder player",
      transcript: createTranscript(),
      transcriptLabel: "Read the complete transcript",
    });

    expect(html).toContain("<details");
    expect(html).toContain(">Read the complete transcript</summary>");
    expect(html).toContain("A complete sample transcript used only for component tests.");
    expect(html).not.toContain("<track");
  });

  it("supports captions and a transcript together", () => {
    const html = renderVideoPlayer({
      video: createVideoAsset(),
      poster: createPosterAsset(),
      label: "Video résumé placeholder player",
      captions: createCaptionAsset(),
      captionLabel: "English captions",
      transcript: createTranscript(),
    });

    expect(html).toContain('kind="captions"');
    expect(html).toContain("<details");
    expect(html).toContain("A complete sample transcript used only for component tests.");
  });

  it("rejects a configuration with neither captions nor a transcript", () => {
    expect(() =>
      renderVideoPlayer({
        video: createVideoAsset(),
        poster: createPosterAsset(),
        label: "Video résumé placeholder player",
      }),
    ).toThrow(/captions or a complete transcript/);
  });

  it("rejects an incomplete transcript or a caption track without a label", () => {
    expect(() =>
      renderVideoPlayer({
        video: createVideoAsset(),
        poster: createPosterAsset(),
        label: "Video résumé placeholder player",
        transcript: { complete: false, text: "Incomplete" } as unknown as Transcript,
      }),
    ).toThrow(/complete transcript/);

    expect(() =>
      renderVideoPlayer({
        video: createVideoAsset(),
        poster: createPosterAsset(),
        label: "Video résumé placeholder player",
        captions: createCaptionAsset(),
      }),
    ).toThrow(/captionLabel/);

    expect(() =>
      renderVideoPlayer({
        video: createVideoAsset(),
        poster: createPosterAsset(),
        label: "Video résumé placeholder player",
        captions: createCaptionAsset(),
        captionLabel: "   ",
      }),
    ).toThrow(/captionLabel/);
  });

  it("provides an accessible name and human-readable labels", () => {
    const html = renderVideoPlayer({
      video: createVideoAsset(),
      poster: createPosterAsset(),
      label: "Shahadat Himel video résumé",
      captions: createCaptionAsset(),
      captionLabel: "English captions",
      transcript: createTranscript(),
      transcriptLabel: "Transcript",
    });

    expect(html).toContain('aria-label="Shahadat Himel video résumé"');
    expect(html).toContain('label="English captions"');
    expect(html).toContain(">Transcript</summary>");
  });

  it("rejects a missing or blank accessible label", () => {
    expect(() =>
      renderVideoPlayer({
        video: createVideoAsset(),
        poster: createPosterAsset(),
        label: "",
        captions: createCaptionAsset(),
        captionLabel: "English captions",
      }),
    ).toThrow(/accessible label/);

    expect(() =>
      renderVideoPlayer({
        video: createVideoAsset(),
        poster: createPosterAsset(),
        label: "   ",
        captions: createCaptionAsset(),
        captionLabel: "English captions",
      }),
    ).toThrow(/accessible label/);
  });

  it("rejects non-local video or poster assets and invalid captions", () => {
    expect(() =>
      renderVideoPlayer({
        video: {
          ...createVideoAsset(),
          path: "https://example.com/video.mp4",
        } as unknown as VideoAsset,
        poster: createPosterAsset(),
        label: "Video résumé placeholder player",
        captions: createCaptionAsset(),
        captionLabel: "English captions",
      }),
    ).toThrow(/valid VideoAsset/);

    expect(() =>
      renderVideoPlayer({
        video: createVideoAsset(),
        poster: {
          ...createPosterAsset(),
          path: "https://example.com/poster.png",
        } as unknown as ImageAsset,
        label: "Video résumé placeholder player",
        captions: createCaptionAsset(),
        captionLabel: "English captions",
      }),
    ).toThrow(/valid ImageAsset poster/);

    expect(() =>
      renderVideoPlayer({
        video: createVideoAsset(),
        poster: createPosterAsset(),
        label: "Video résumé placeholder player",
        captions: {
          ...createCaptionAsset(),
          path: "https://example.com/captions.vtt",
        } as unknown as CaptionAsset,
        captionLabel: "English captions",
      }),
    ).toThrow(/valid CaptionAsset/);
  });

  it("rejects protocol-relative and traversal paths on video, poster, and captions", () => {
    const invalidCases = [
      ["video", "//example.com/sample-video.mp4", /valid VideoAsset/],
      ["video", "/media/video/../sample-video.mp4", /valid VideoAsset/],
      ["poster", "//example.com/sample-poster.png", /valid ImageAsset poster/],
      ["poster", "/media/images/../sample-poster.png", /valid ImageAsset poster/],
      ["captions", "//example.com/sample-captions-en.vtt", /valid CaptionAsset/],
      ["captions", "/media/captions/../sample-captions-en.vtt", /valid CaptionAsset/],
    ] as const;

    for (const [kind, path, message] of invalidCases) {
      expect(() => renderWithInvalidAssetPath(kind, path)).toThrow(message);
    }
  });

  it("does not render third-party embeds, custom player runtime, or scripted controls", () => {
    const html = renderVideoPlayer({
      video: createVideoAsset(),
      poster: createPosterAsset(),
      label: "Video résumé placeholder player",
      captions: createCaptionAsset(),
      captionLabel: "English captions",
      transcript: createTranscript(),
    });

    expect(html).not.toContain("<iframe");
    expect(html).not.toContain("<embed");
    expect(html).not.toContain("<object");
    expect(html).not.toContain("<script");
    expect(html).not.toContain("<button");
    expect(html).not.toContain("http://");
    expect(html).not.toContain("https://");
    expect(html).not.toContain("controlslist");
  });
});
