'use client';
import { useEffect, useState } from 'react';
import { Image, Video } from 'lucide-react';
import { useAdmin } from '../lib/admin-context';
import { inspectMediaUpload } from '../lib/media-upload-preview';
import { Modal } from '../components/ui/dialog';

export function MediaUploadReview({
  files,
  onClose,
  onUpload,
}: {
  files: File[];
  onClose: () => void;
  onUpload: (valid: File[]) => void;
}) {
  const { t, tp } = useAdmin();
  const batch = files
    .slice(0, 10)
    .map((file) => ({ file, ...inspectMediaUpload(file) }));
  const valid = batch.filter(({ error }) => !error).map(({ file }) => file);
  return (
    <Modal
      title={t('handoffReviewUploads')}
      description={t('handoffReviewUploadsDescription')}
      size="lg"
      onClose={onClose}
    >
      {files.length > 10 && (
        <p role="alert" className="field-error">
          {t('handoffUploadLimit')}
        </p>
      )}
      <ul className="handoff-upload-review">
        {batch.map(({ file, kind, error }, index) => (
          <li key={`${file.name}-${index}`}>
            <UploadThumbnail
              file={file}
              preview={kind === 'image' && !error}
              video={kind === 'video'}
            />
            <span dir="auto">{file.name}</span>
            {error && (
              <span className="field-error">
                {t(
                  error === 'type'
                    ? 'handoffUploadTypeError'
                    : error === 'empty'
                      ? 'handoffUploadEmpty'
                      : 'handoffUploadSizeError',
                  { limit: kind === 'video' ? 300 : 25 },
                )}
              </span>
            )}
          </li>
        ))}
      </ul>
      <div className="dialog-actions">
        <button type="button" className="btn" onClick={onClose}>
          {t('cancel')}
        </button>
        <button
          type="button"
          className="btn btn-primary"
          data-guide="media-confirm-upload"
          disabled={!valid.length}
          onClick={() => onUpload(valid)}
        >
          {tp('handoffUploadFiles', valid.length)}
        </button>
      </div>
    </Modal>
  );
}

function UploadThumbnail({
  file,
  preview,
  video,
}: {
  file: File;
  preview: boolean;
  video: boolean;
}) {
  const [url, setUrl] = useState('');
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!preview) return;
    const next = URL.createObjectURL(file);
    setUrl(next);
    setFailed(false);
    return () => URL.revokeObjectURL(next);
  }, [file, preview]);
  return (
    <span className="handoff-upload-thumbnail">
      {url && !failed ? (
        <img src={url} alt="" onError={() => setFailed(true)} />
      ) : video ? (
        <Video size={24} aria-hidden />
      ) : (
        <Image size={24} aria-hidden />
      )}
    </span>
  );
}
