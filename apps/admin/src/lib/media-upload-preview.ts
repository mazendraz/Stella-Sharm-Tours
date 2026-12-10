const imageTypes = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/heic',
  'image/heif',
]);
const videoTypes = new Set(['video/mp4', 'video/quicktime']);
export const mediaUploadAccept = [
  ...imageTypes,
  ...videoTypes,
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.avif',
  '.heic',
  '.heif',
  '.mp4',
  '.mov',
].join(',');

export function inspectMediaUpload(
  file: Pick<File, 'name' | 'size' | 'type'>,
): { kind?: 'image' | 'video'; error?: 'size' | 'type' | 'empty' } {
  const generic = !file.type || file.type === 'application/octet-stream';
  const kind =
    imageTypes.has(file.type) ||
    (generic && /\.(jpe?g|png|webp|avif|hei[cf])$/i.test(file.name))
      ? 'image'
      : videoTypes.has(file.type) ||
          (generic && /\.(mp4|mov)$/i.test(file.name))
        ? 'video'
        : undefined;
  if (!kind) return { error: 'type' };
  if (!file.size) return { kind, error: 'empty' };
  if (file.size > (kind === 'image' ? 25 : 300) * 1024 * 1024)
    return { kind, error: 'size' };
  return { kind };
}
