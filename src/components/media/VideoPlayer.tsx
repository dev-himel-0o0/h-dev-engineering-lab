import {
  CaptionAssetSchema,
  ImageAssetSchema,
  NonEmptyTextSchema,
  TranscriptSchema,
  VideoAssetSchema,
} from "@/content/schema";
import type { CaptionAsset, ImageAsset, Transcript, VideoAsset } from "@/content/schema";

export type VideoPlayerPreload = "metadata" | "none";

export interface VideoPlayerProps {
  readonly video: VideoAsset;
  readonly poster: ImageAsset;
  /** Accessible name for the native video element. */
  readonly label: string;
  /** Optional local WebVTT caption asset. Requires captionLabel. */
  readonly captions?: CaptionAsset;
  /** Human-readable label for the native caption track. */
  readonly captionLabel?: string;
  /** Optional complete transcript, disclosed with native details/summary. */
  readonly transcript?: Transcript;
  /** Summary label for the transcript disclosure. Defaults to "Read transcript". */
  readonly transcriptLabel?: string;
  /** Native preload behavior; defaults to "metadata". */
  readonly preload?: VideoPlayerPreload;
  readonly className?: string;
}

const DEFAULT_TRANSCRIPT_LABEL = "Read transcript";

/**
 * Renders a native HTML5 video player with browser controls and an optional
 * native transcript disclosure. This is a Server Component: it ships no
 * client-side JavaScript, custom controls, autoplay, or third-party embed.
 *
 * At least one accessible alternative (a WebVTT caption asset or a complete
 * transcript) is required.
 */
export function VideoPlayer({
  video,
  poster,
  label,
  captions,
  captionLabel,
  transcript,
  transcriptLabel,
  preload = "metadata",
  className,
}: VideoPlayerProps) {
  const parsedVideo = VideoAssetSchema.safeParse(video);
  if (!parsedVideo.success) {
    throw new Error("VideoPlayer requires a valid VideoAsset.");
  }

  const parsedPoster = ImageAssetSchema.safeParse(poster);
  if (!parsedPoster.success) {
    throw new Error("VideoPlayer requires a valid ImageAsset poster.");
  }

  const parsedLabel = NonEmptyTextSchema.safeParse(label);
  if (!parsedLabel.success) {
    throw new Error("VideoPlayer requires a non-empty accessible label.");
  }

  if (preload !== "metadata" && preload !== "none") {
    throw new Error('VideoPlayer preload must be "metadata" or "none".');
  }

  const parsedCaptions =
    captions === undefined ? undefined : CaptionAssetSchema.safeParse(captions);
  if (parsedCaptions !== undefined && !parsedCaptions.success) {
    throw new Error("VideoPlayer requires a valid CaptionAsset when captions are provided.");
  }
  const validCaptions = parsedCaptions?.success ? parsedCaptions.data : undefined;

  let validCaptionLabel: string | undefined;
  if (validCaptions !== undefined) {
    const parsedCaptionLabel = NonEmptyTextSchema.safeParse(captionLabel);
    if (!parsedCaptionLabel.success) {
      throw new Error("VideoPlayer requires a non-empty captionLabel when captions are provided.");
    }
    validCaptionLabel = parsedCaptionLabel.data;
  }

  const parsedTranscript =
    transcript === undefined ? undefined : TranscriptSchema.safeParse(transcript);
  if (parsedTranscript !== undefined && !parsedTranscript.success) {
    throw new Error("VideoPlayer requires a complete transcript when transcript is provided.");
  }
  const validTranscript = parsedTranscript?.success ? parsedTranscript.data : undefined;

  let validTranscriptLabel: string | undefined;
  if (validTranscript !== undefined) {
    const parsedTranscriptLabel = NonEmptyTextSchema.safeParse(
      transcriptLabel ?? DEFAULT_TRANSCRIPT_LABEL,
    );
    if (!parsedTranscriptLabel.success) {
      throw new Error(
        "VideoPlayer requires a non-empty transcriptLabel when a transcript is provided.",
      );
    }
    validTranscriptLabel = parsedTranscriptLabel.data;
  }

  if (validCaptions === undefined && validTranscript === undefined) {
    throw new Error("VideoPlayer requires captions or a complete transcript.");
  }

  const validVideo = parsedVideo.data;
  const validPoster = parsedPoster.data;
  const containerClassName = ["w-full min-w-0 max-w-full space-y-4", className]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={containerClassName}>
      <video
        controls
        playsInline
        preload={preload}
        poster={validPoster.path}
        width={validVideo.width}
        height={validVideo.height}
        aria-label={parsedLabel.data}
        className="block h-auto w-full max-w-full rounded-[var(--radius-sm)] border border-rule bg-paper"
        style={{ aspectRatio: `${validVideo.width} / ${validVideo.height}` }}
      >
        <source src={validVideo.path} type={validVideo.mimeType} />
        {validCaptions !== undefined && validCaptionLabel !== undefined ? (
          <track
            kind="captions"
            src={validCaptions.path}
            srcLang={validCaptions.language}
            label={validCaptionLabel}
          />
        ) : null}
      </video>
      {validTranscript !== undefined && validTranscriptLabel !== undefined ? (
        <details className="rounded-[var(--radius-sm)] border border-rule bg-paper px-4 py-3 text-ink">
          <summary className="min-h-6 cursor-pointer py-1 font-mono text-xs font-medium tracking-[0.16em] text-muted uppercase [overflow-wrap:anywhere]">
            {validTranscriptLabel}
          </summary>
          <p className="mt-3 max-w-measure whitespace-pre-line text-base leading-relaxed text-ink [overflow-wrap:anywhere]">
            {validTranscript.text}
          </p>
        </details>
      ) : null}
    </div>
  );
}
