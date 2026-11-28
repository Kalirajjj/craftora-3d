/**
 * Cloudinary image delivery and optimization utilities for Craftora 3D.
 */
export function getOptimizedImageUrl(url?: string, width?: number): string {
  if (!url) return '/images/products/astronaut.svg';
  if (!url.includes('res.cloudinary.com')) return url;

  // Preserve existing transformations if already present
  if (url.includes('/f_auto,q_auto')) return url;

  const transforms = ['f_auto', 'q_auto'];
  if (width && width > 0) {
    transforms.push(`w_${width}`);
  }
  const transformSegment = transforms.join(',') + '/';

  if (url.includes('/image/upload/')) {
    return url.replace('/image/upload/', `/image/upload/${transformSegment}`);
  }
  return url;
}

/**
 * Fallback handler for HTML <img> error events
 */
export function handleImageFallback(event: Event, fallbackUrl = '/images/products/astronaut.svg'): void {
  const img = event.target as HTMLImageElement;
  if (img && !img.src.includes('astronaut.svg')) {
    img.src = fallbackUrl;
  }
}
