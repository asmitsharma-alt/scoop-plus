import { PlayableAsset } from '../types/media';
import { MediaType } from '../types/tmdb';
import { CatalogService } from '../services/catalogService';

/**
 * Resolves a playable asset for any title or episode.
 * Exclusively indexes and streams verified, playable video assets.
 */
export function getPlayableAssetForTitle(
  tmdbId: number,
  mediaType: MediaType,
  titleName: string,
  trailerKey?: string | null,
  seasonNumber: number = 1,
  episodeNumber: number = 1,
  franchiseId?: string
): PlayableAsset | null {
  // 1. Try resolving through franchiseId or tmdbId
  let franchise = franchiseId ? CatalogService.getFranchiseById(franchiseId) : undefined;
  if (!franchise) {
    franchise = CatalogService.getFranchiseByTmdbId(tmdbId);
  }

  // 2. Fallback matching by title keywords
  if (!franchise) {
    const lower = titleName.toLowerCase();
    if (lower.includes('pokemon') || lower.includes('pokémon')) {
      franchise = CatalogService.getFranchiseById('pokemon');
    } else if (lower.includes('doraemon') && (lower.includes('movie') || lower.includes('stand by me'))) {
      franchise = CatalogService.getFranchiseById('doraemon_movies');
    } else if (lower.includes('doraemon')) {
      franchise = CatalogService.getFranchiseById('doraemon');
    } else if (lower.includes('shinchan') || lower.includes('shin-chan') || lower.includes('crayon')) {
      if (lower.includes('movie') || mediaType === 'movie') {
        franchise = CatalogService.getFranchiseById('shinchan_movies') || CatalogService.getFranchiseById('shinchan');
      } else {
        franchise = CatalogService.getFranchiseById('shinchan');
      }
    } else if (lower.includes('oggy')) {
      franchise = CatalogService.getFranchiseById('oggy');
    } else if (lower.includes('bheem')) {
      franchise = CatalogService.getFranchiseById('chhotabheem');
    } else if (lower.includes('ben 10') || lower.includes('ben10') || lower.includes('omnitrix')) {
      franchise = CatalogService.getFranchiseById('ben10');
    } else if (lower.includes('luckyman') || lower.includes('lucky man') || lower.includes('tottemo')) {
      franchise = CatalogService.getFranchiseById('luckyman');
    } else if (lower.includes('adventure time') || lower.includes('finn and jake') || lower.includes('finn & jake')) {
      franchise = CatalogService.getFranchiseById('adventure_time');
    } else if (lower.includes('haddi') || lower.includes('billy and mandy') || lower.includes('billy & mandy') || lower.includes('grim adventures')) {
      franchise = CatalogService.getFranchiseById('haddi_mera_buddy');
    }
  }

  if (franchise) {
    const asset = CatalogService.getPlayableAsset(franchise.id, seasonNumber, episodeNumber);
    if (asset && asset.hasFullStream && asset.sources.length > 0) {
      asset.trailerKey = trailerKey || null;
      return asset;
    }
  }

  return null;
}
