import { useState } from 'react';
import { Loader2, MessageSquare, Send } from 'lucide-react';
import { formatProjectDate } from '../projects/projectMeta';

export default function IssueComments({
  comments,
  isLoading,
  error,
  onAddComment,
}) {
  const [content, setContent] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setFieldError('');
    setSubmitError('');

    const trimmed = content.trim();
    if (!trimmed) {
      setFieldError('Comment cannot be empty');
      return;
    }

    if (trimmed.length > 2000) {
      setFieldError('Comment must be at most 2000 characters');
      return;
    }

    setIsSubmitting(true);
    try {
      await onAddComment(trimmed);
      setContent('');
    } catch (err) {
      setSubmitError(err?.response?.data?.error?.message || err?.message || 'Failed to post comment.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="bg-surface border border-border rounded-lg p-6 shadow-card space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-primary" aria-hidden="true" />
          <h2 className="text-base font-semibold text-ink">Comments</h2>
        </div>
        <span className="text-xs text-ink-secondary">{comments.length} total</span>
      </div>

      {isLoading ? (
        <div className="flex items-center gap-2 text-sm text-ink-secondary py-4">
          <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
          <span>Loading comments...</span>
        </div>
      ) : error ? (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      ) : comments.length === 0 ? (
        <p className="text-sm text-ink-secondary border border-dashed border-border rounded-md p-4 bg-canvas/50">
          No comments yet. Share reproduction notes or status updates below.
        </p>
      ) : (
        <ul className="space-y-3">
          {comments.map((comment) => (
            <li
              key={comment.id}
              className="rounded-md border border-border bg-canvas/50 p-3.5 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-ink">{comment.author?.name || 'Unknown'}</span>
                <span className="text-ink-secondary">
                  {formatProjectDate(comment.createdAt)}
                </span>
              </div>
              <p className="text-sm text-ink whitespace-pre-line">{comment.content}</p>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-2.5 pt-2 border-t border-border">
        <label htmlFor="issue-comment-input" className="block text-sm font-medium text-ink">
          Add a comment
        </label>
        <textarea
          id="issue-comment-input"
          rows={3}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Write an update or technical note..."
          className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-secondary/60 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
        />
        {fieldError && <p className="text-xs text-red-600">{fieldError}</p>}
        {submitError && (
          <p role="alert" className="text-xs text-red-600">
            {submitError}
          </p>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-60 transition-colors"
          >
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{isSubmitting ? 'Posting...' : 'Post comment'}</span>
          </button>
        </div>
      </form>
    </section>
  );
}
