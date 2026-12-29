export type TripMediaValue = {
  cover: string | null;
  gallery: string[];
  videos: string[];
};
/** Rows in the order visitors swipe: cover, videos, then the other photos. */
export function tripMediaRows(v: TripMediaValue) {
  return [
    ...(v.cover ? [{ mediaId: v.cover, role: 'cover' as const }] : []),
    ...v.videos.map((mediaId) => ({ mediaId, role: 'video' as const })),
    ...v.gallery
      .filter((mediaId) => mediaId !== v.cover)
      .map((mediaId) => ({ mediaId, role: 'gallery' as const })),
  ];
}
