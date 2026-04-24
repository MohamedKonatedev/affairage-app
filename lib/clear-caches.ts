/**
 * @deprecated Préférer `lib/cache-manager`.
 */
export {
  AFFAIRAGE_CONTENT_CACHE_CLEARED,
  clearAllCache,
  clearAllCache as clearAllSafeCaches,
  clearContentCache,
  clearContentCache as clearContentDataCaches,
  clearImageCache,
  clearImageCache as clearImageCachesOnly,
  formatMegabytesLabel,
  getCacheUsage,
  type CacheUsageSnapshot,
} from "./cache-manager";
