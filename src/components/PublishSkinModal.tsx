import React, { useId, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Check, Share2, ShieldCheck, X } from 'lucide-react';
import { NotebookCustomization, PublishedOctoberSkin, UserProfile } from '../types';
import { sanitizeAndScopeCss, validateCustomizationInput } from '../utils/notebookCustomizer';
import { useModalAccessibility } from '../hooks/useModalAccessibility';
import { SkinMiniDeskPreview } from './SkinMiniDeskPreview';

interface PublishSkinModalProps {
  customization: NotebookCustomization;
  profile: UserProfile;
  onPublish: (skin: PublishedOctoberSkin) => void;
  onClose: () => void;
}

export const PublishSkinModal: React.FC<PublishSkinModalProps> = ({
  customization,
  profile,
  onPublish,
  onClose,
}) => {
  const [title, setTitle] = useState(customization.skinName || 'My Custom October');
  const [description, setDescription] = useState(
    'Crafted in October Indie Studio for late-night writing sessions.'
  );
  const [tagsInput, setTagsInput] = useState(
    `${customization.typography}, ${customization.layoutMode}, ${
      customization.surfacePattern !== 'none' ? customization.surfacePattern : customization.surfaceChrome
    }`
  );
  const [published, setPublished] = useState(false);
  const dialogRef = useRef<HTMLFormElement>(null);
  const fieldId = useId();
  useModalAccessibility(dialogRef, onClose);

  const cssCheck = sanitizeAndScopeCss(customization.customCss);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const validated = validateCustomizationInput({
      ...customization,
      skinName: title.trim(),
      author: profile.displayName || 'Writer',
    });

    const safeConfig = validated.ok ? validated.config : customization;
    const now = Date.now();
    const tags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 5);

    const newSkin: PublishedOctoberSkin = {
      id: `skin-${now}`,
      authorId: profile.uid || 'local-writer',
      authorName: profile.displayName || 'Writer',
      authorHandle: (profile.handle || 'october_writer').replace(/[^a-zA-Z0-9_.-]/g, '_'),
      title: title.trim().slice(0, 80),
      description: description.trim().slice(0, 400),
      tags,
      likes: 0,
      clones: 0,
      customization: safeConfig,
      createdAt: now,
      updatedAt: now,
    };

    onPublish(newSkin);
    setPublished(true);
    setTimeout(() => {
      onClose();
    }, 650);
  };

  return (
    <div
      data-protected-shell="true"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-4"
    >
      <motion.form
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={fieldId + '-heading'}
        tabIndex={-1}
        initial={{ scale: 0.96, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.96, opacity: 0 }}
        onSubmit={handleSubmit}
        className="w-full max-w-lg rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-hairline)]">
          <div>
            <h2 id={fieldId + '-heading'} className="font-editorial text-xl font-medium text-[var(--text-primary)]">
              Publish Your October
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Show off your custom layout, colors, and safe CSS in the Public Feed Skins showcase.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close publish skin dialog"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <SkinMiniDeskPreview
            customization={customization}
            title={title || 'My October'}
            showTelemetry
          />

          <div className="space-y-1">
            <label htmlFor={fieldId + '-title'} className="text-xs font-medium text-[var(--text-secondary)]">
              Version Title
            </label>
            <input
              id={fieldId + '-title'}
              type="text"
              required
              maxLength={80}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Rainy Cedarwood Notebook"
              className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor={fieldId + '-description'} className="text-xs font-medium text-[var(--text-secondary)]">
              Designer Note
            </label>
            <textarea
              id={fieldId + '-description'}
              rows={2}
              maxLength={400}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Tell other writers what mood or workflow this setup was designed for..."
              className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor={fieldId + '-tags'} className="text-xs font-medium text-[var(--text-secondary)]">
              Showcase Tags (comma separated)
            </label>
            <input
              type="text"
              id={fieldId + '-tags'}
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="Serif, Borderless, Cozy"
              className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
            />
          </div>

          <div className="flex items-start gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 p-3 text-[11px] text-[var(--text-muted)]">
            <ShieldCheck className="w-4 h-4 text-[var(--ink-warm)] shrink-0 mt-0.5" />
            <span>
              Your custom CSS is sanitized before publishing and scoped strictly to viewers&apos;
              writing canvas.
              {cssCheck.warnings.length > 0
                ? ` (${cssCheck.warnings.length} unsafe rule notice filtered.)`
                : ''}
            </span>
          </div>
        </div>

        <div className="px-6 py-3.5 border-t border-[var(--border-hairline)] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={published}
            className="px-4 py-2 rounded-lg text-xs font-medium bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:opacity-90 flex items-center gap-1.5"
          >
            {published ? (
              <>
                <Check className="w-3.5 h-3.5" />
                Published!
              </>
            ) : (
              <>
                <Share2 className="w-3.5 h-3.5" />
                Publish to Feed
              </>
            )}
          </button>
        </div>
      </motion.form>
    </div>
  );
};
