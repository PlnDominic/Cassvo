import { Check, Loader2, TriangleAlert, X } from "lucide-react";
import { Avatar } from "../dashboard/avatar";
import { StarRating } from "../ui/star-rating";
import { FLAG_CONFIG } from "./review-flag-badges";
import type { ModerationReview } from "@/lib/types/review-moderation";

export function ModerationDetailPanel({
  review,
  onApprove,
  onReject,
  pending,
  error,
}: {
  review: ModerationReview;
  onApprove: () => void;
  onReject: () => void;
  pending: boolean;
  error: string | null;
}) {
  return (
    <div className="rounded-2xl bg-white p-6 shadow-[6px_6px_54px_0px_rgba(0,0,0,0.04)]">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <Avatar name={review.name} src={review.avatarUrl} size={52} />
          <div>
            <p className="text-base font-medium text-ink">
              {review.name}, {review.location}
            </p>
            <p className="text-xs text-muted">{review.timeAgo}</p>
            <p className="text-xs text-muted">Reviewed: {review.business}</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="text-sm font-medium text-ink">{review.business}</p>
            <p className="text-xs text-muted">{review.businessCategory}</p>
            <p className="text-xs text-muted">{review.businessLocation}</p>
          </div>
          <div className="relative size-14 shrink-0 overflow-hidden rounded-xl">
            {review.businessPhotoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- remote Supabase storage URL
              <img src={review.businessPhotoUrl} alt={review.business} className="size-full object-cover" />
            ) : (
              <div className="size-full bg-surface" />
            )}
          </div>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-x-10 gap-y-3">
        <div>
          <p className="mb-1 text-xs text-muted">Rating</p>
          <StarRating rating={review.rating} count={review.reviewCount} size={16} textClassName="text-ink" />
        </div>
        <div>
          <p className="mb-1 text-xs text-muted">Date</p>
          <p className="text-sm font-medium text-ink">{review.date}</p>
        </div>
        <div>
          <p className="mb-1 text-xs text-muted">Price</p>
          <p className="text-sm font-medium text-ink">{"¢".repeat(review.price)}</p>
        </div>
        <div>
          <p className="mb-1 text-xs text-muted">Crowd Level</p>
          <span className="inline-flex rounded-full border border-brand-red bg-brand-red/10 px-3 py-1 text-xs font-medium text-brand-red">
            {review.crowdLevel}
          </span>
        </div>
      </div>

      {review.flags.length > 0 && (
        <div className="mt-5 flex flex-col gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4">
          {review.flags.map((flag) => (
            <p key={flag} className="flex items-start gap-2 text-sm text-amber-800">
              <TriangleAlert size={16} className="mt-0.5 shrink-0" />
              <span>
                <span className="font-medium">{FLAG_CONFIG[flag].label}:</span> {FLAG_CONFIG[flag].detail}
              </span>
            </p>
          ))}
        </div>
      )}

      <div className="mt-5">
        <p className="mb-2 text-xs text-muted">Review</p>
        <p className="text-sm leading-relaxed text-ink">{review.text}</p>
      </div>

      <div className="mt-4 grid grid-cols-4 gap-2">
        {review.photos.slice(0, 3).map((photo, i) => (
          <div key={i} className="relative aspect-square overflow-hidden rounded-xl bg-surface">
            {/* eslint-disable-next-line @next/next/no-img-element -- remote Supabase storage URL */}
            <img src={photo} alt="" className="size-full object-cover" />
          </div>
        ))}
        {review.photos.length > 3 && (
          <div className="relative aspect-square overflow-hidden rounded-xl bg-surface">
            {/* eslint-disable-next-line @next/next/no-img-element -- remote Supabase storage URL */}
            <img src={review.photos[3]} alt="" className="size-full object-cover brightness-50" />
            <div className="absolute inset-0 flex items-center justify-center text-lg font-medium text-white">
              {review.photos.length - 3}+
            </div>
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-4 text-sm text-ink-soft">
        {review.tags.map((tag) => (
          <span key={tag} className="flex items-center gap-1.5">
            {tag}
          </span>
        ))}
      </div>

      <div className="mt-6 flex items-center gap-3">
        <button
          type="button"
          onClick={onApprove}
          disabled={pending}
          className="flex items-center gap-2 rounded-xl bg-brand-red px-6 py-3 text-sm font-medium text-white disabled:opacity-50"
        >
          {pending ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
          Approve
        </button>
        <button
          type="button"
          onClick={onReject}
          disabled={pending}
          className="flex items-center gap-2 rounded-xl border border-hairline px-6 py-3 text-sm font-medium text-ink disabled:opacity-50"
        >
          {pending ? <Loader2 size={16} className="animate-spin" /> : <X size={16} />}
          Reject
        </button>
        {error && (
          <span className="flex items-center gap-1.5 text-sm font-medium text-brand-red">
            <TriangleAlert size={14} />
            {error}
          </span>
        )}
      </div>
    </div>
  );
}
