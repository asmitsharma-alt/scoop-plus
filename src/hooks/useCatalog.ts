import { useState, useEffect, useMemo, useCallback } from 'react';
import { CatalogService } from '../services/catalogService';
import { CatalogFranchise, FullCatalog } from '../types/media';

export function useCatalog() {
  const [catalog, setCatalog] = useState<FullCatalog>(() => CatalogService.getCurrentCatalog());
  const [isSyncing, setIsSyncing] = useState<boolean>(() => CatalogService.isSyncingCatalog());

  useEffect(() => {
    // 1. Kick off catalog initialization (Hydrate from cache + SWR check)
    CatalogService.init();

    // 2. Subscribe to catalog changes
    const unsubscribe = CatalogService.subscribe((updated) => {
      setCatalog(updated);
      setIsSyncing(CatalogService.isSyncingCatalog());
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const franchises = useMemo<CatalogFranchise[]>(() => {
    return catalog.franchises;
  }, [catalog]);

  const curatedRails = useMemo(() => {
    return CatalogService.getCuratedRails();
  }, [catalog]);

  const featuredHero = useMemo(() => {
    return CatalogService.getFeaturedHero();
  }, [catalog]);

  const syncCatalog = useCallback(async (force: boolean = false): Promise<boolean> => {
    setIsSyncing(true);
    try {
      return await CatalogService.checkAndUpdateCatalog(force);
    } finally {
      setIsSyncing(false);
    }
  }, []);

  return {
    catalog,
    franchises,
    curatedRails,
    featuredHero,
    isSyncing,
    syncCatalog
  };
}
