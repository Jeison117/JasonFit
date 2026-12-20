import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';
import { readCache, writeCache } from '../lib/cache';
import type { UserSettings } from '../types/database';

export type UserSettingsPatch = Pick<
  UserSettings,
  | 'daily_calories_goal'
  | 'daily_protein_goal'
  | 'daily_carbs_goal'
  | 'daily_fat_goal'
  | 'weekly_workout_goal'
>;

const SETTINGS_CACHE_KEY = 'settings';

export function useSettings() {
  const cached = readCache<UserSettings>(SETTINGS_CACHE_KEY);
  const [settings, setSettings] = useState<UserSettings | null>(cached);
  const [loading, setLoading] = useState(!cached);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchSettings = useCallback(async () => {
    setError(null);
    try {
      const next = await apiRequest<UserSettings>('/api/settings');
      setSettings(next);
      writeCache(SETTINGS_CACHE_KEY, next);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'No se pudieron cargar los objetivos.';
      setError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const loadInitial = async () => {
      setError(null);
      try {
        const next = await apiRequest<UserSettings>('/api/settings');
        if (!active) return;
        setSettings(next);
        writeCache(SETTINGS_CACHE_KEY, next);
      } catch (err) {
        if (!active) return;
        const message =
          err instanceof Error
            ? err.message
            : 'No se pudieron cargar los objetivos.';
        setError(message);
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadInitial();
    return () => {
      active = false;
    };
  }, []);

  const updateSettings = useCallback(
    async (patch: Partial<UserSettingsPatch>): Promise<boolean> => {
      if (!settings) return false;
      const previous = settings;
      const optimistic: UserSettings = {
        ...settings,
        ...patch,
        updated_at: new Date().toISOString(),
      };

      setSettings(optimistic);
      writeCache(SETTINGS_CACHE_KEY, optimistic);
      setSaving(true);
      setError(null);

      try {
        const saved = await apiRequest<UserSettings>(
          `/api/settings/${encodeURIComponent(settings.id)}`,
          {
            method: 'PATCH',
            body: JSON.stringify(patch),
          }
        );
        setSettings(saved);
        writeCache(SETTINGS_CACHE_KEY, saved);
        return true;
      } catch (err) {
        setSettings(previous);
        writeCache(SETTINGS_CACHE_KEY, previous);
        const message =
          err instanceof Error
            ? err.message
            : 'No se pudieron guardar los cambios.';
        setError(message);
        return false;
      } finally {
        setSaving(false);
      }
    },
    [settings]
  );

  return {
    settings,
    loading,
    saving,
    error,
    updateSettings,
    refetch: fetchSettings,
  };
}
