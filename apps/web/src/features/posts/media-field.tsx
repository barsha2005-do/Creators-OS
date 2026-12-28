import { MAX_ATTACHMENTS, type MediaDto } from "@postroom/shared";
import { useMutation } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Upload, X } from "lucide-react";
import { useId, useState, type DragEvent } from "react";
import { api, ApiError, errorMessage } from "@/lib/api";
import { MediaPreview } from "./media-preview";

const MAX_BYTES = 100 * 1024 * 1024;
const ACCEPT = "image/jpeg,image/png,image/webp,image/gif,video/mp4,video/quicktime,video/webm";
const ICON_BUTTON = "hover:bg-sunken grid size-9 place-items-center rounded-lg disabled:opacity-35";

async function uploadFile(file: File): Promise<MediaDto> {
  if (file.size > MAX_BYTES) throw new ApiError(413, "over the 100 MB limit");
  const form = new FormData();
  form.set("file", file);
  return api<MediaDto>("/media", "POST", form);
}

function move<T>(items: T[], from: number, to: number): T[] {
  const next = items.toSpliced(from, 1);
  return next.toSpliced(to, 0, items[from]!);
}

function AttachmentList({ media, onChange }: { media: MediaDto[]; onChange: (media: MediaDto[]) => void }) {
  return (
    <ol aria-label="Attachments, in posting order" className="mb-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
      {media.map((item, index) => (
        <li key={item.id} className="border-line overflow-hidden rounded-lg border">
          <MediaPreview media={item} className="h-32 rounded-none" />
          <div className="flex items-center justify-between px-1">
            <button
              type="button"
              className={ICON_BUTTON}
              disabled={index === 0}
              aria-label={`Move ${item.name} earlier`}
              onClick={() => onChange(move(media, index, index - 1))}
            >
              <ArrowLeft aria-hidden className="size-4" />
            </button>
            <span className="text-muted text-sm tabular-nums">
              {index + 1} of {media.length}
            </span>
            <button
              type="button"
              className={ICON_BUTTON}
              disabled={index === media.length - 1}
              aria-label={`Move ${item.name} later`}
              onClick={() => onChange(move(media, index, index + 1))}
            >
              <ArrowRight aria-hidden className="size-4" />
            </button>
            <button
              type="button"
              className={`${ICON_BUTTON} text-danger`}
              aria-label={`Remove ${item.name}`}
              onClick={() => onChange(media.filter(({ id }) => id !== item.id))}
            >
              <X aria-hidden className="size-4" />
            </button>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function MediaField({
  media,
  onChange,
  onBusyChange,
}: {
  media: MediaDto[];
  /** Takes an update function too, since other edits can happen during an upload. */
  onChange: (media: MediaDto[] | ((current: MediaDto[]) => MediaDto[])) => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const inputId = useId();
  const [isDragging, setIsDragging] = useState(false);
  const remaining = MAX_ATTACHMENTS - media.length;

  const upload = useMutation({
    /** Uploads one at a time and returns a line for each file that failed. */
    mutationFn: async (files: File[]) => {
      const problems: string[] = [];
      for (const file of files.slice(0, remaining)) {
        try {
          const item = await uploadFile(file);
          onChange((current) => [...current, item]);
        } catch (error) {
          problems.push(`${file.name}: ${errorMessage(error)}`);
        }
      }
      if (files.length > remaining) problems.push(`Only ${MAX_ATTACHMENTS} files fit in one post`);
      return problems;
    },
    onMutate: () => onBusyChange(true),
    onSettled: () => onBusyChange(false),
  });

  function add(list: FileList | null) {
    const files = [...(list ?? [])];
    if (files.length > 0 && !upload.isPending) upload.mutate(files);
  }
  function handleDrop(event: DragEvent) {
    event.preventDefault();
    setIsDragging(false);
    add(event.dataTransfer.files);
  }

  return (
    <div>
      {media.length > 0 && <AttachmentList media={media} onChange={onChange} />}
      {remaining > 0 && (
        <label
          htmlFor={inputId}
          onDragOver={(event) => {
            event.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`has-focus-visible:outline-primary hover:border-primary hover:bg-primary-wash flex cursor-pointer flex-col items-center gap-1 rounded-lg border-2 border-dashed px-4 transition-colors ${isDragging ? "border-primary bg-primary-wash" : "border-line"} text-center has-focus-visible:outline-2 ${media.length > 0 ? "py-4" : "py-8"}`}
        >
          <Upload aria-hidden className="text-muted size-6" />
          <span className="text-sm">
            {upload.isPending ? (
              "Uploading…"
            ) : (
              <>
                Drag and drop, or{" "}
                <span className="text-primary font-medium underline">
                  {media.length > 0 ? "add more files" : "browse files"}
                </span>
              </>
            )}
          </span>
          <span className="text-muted text-xs">
            JPEG, PNG, WebP, GIF, MP4, MOV or WebM, up to 100 MB each and {MAX_ATTACHMENTS} files
          </span>
          <input
            id={inputId}
            type="file"
            multiple
            accept={ACCEPT}
            disabled={upload.isPending}
            className="sr-only"
            onChange={(event) => {
              add(event.target.files);
              // Lets the same file be chosen again after an error.
              event.target.value = "";
            }}
          />
        </label>
      )}
      {upload.data && upload.data.length > 0 && (
        <ul role="alert" className="text-danger mt-2 text-sm">
          {upload.data.map((problem) => (
            <li key={problem}>{problem}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
