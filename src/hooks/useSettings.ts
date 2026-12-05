import { useCallback, useEffect, useState } from 'react';
import { readCache, writeCache } from '../lib/cache';
import { insforge } from '../lib/insforge';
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

const DEFAULT_SETTINGS: UserSettingsPatch = {
  daily_calories_goal: 2200,
  daily_protein_goal: 150,
  daily_carbs_goal: 220,
  daily_fat_goal: 70,
  weekly_workout_goal: 4,
};

export function useSettings() {
  const cached = readCache<UserSettings>(SETTINGS_CACHE_KEY);
  const [settings, setSettings] = useState<UserSettings | null>(cached);
  const [loading, setLoading] = useState(!cached);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchSettings = useCallback(async () => {
    setError(null);
    try {
      const { data, error: fetchError } = await insforge.database
        .from('user_settings')
        .select('id,daily_calories_goal,daily_protein_goal,daily_carbs_goal,daily_fat_goal,weekly_workout_goal,updated_at')
        .limit(1);

      if (fetchError) {
        throw fetchError;
      }

      if (data && data.length > 0) {
        const next = data[0] as UserSettings;
        setSettings(next);
        writeCache(SETTINGS_CACHE_KEY, next);
      } else {
        const { data: created, error: insertError } = await insforge.database
          .from('user_settings')
          .insert([DEFAULT_SETTINGS])
          .select();

        if (insertError) {
          throw insertError;
        }
        if (created && created.length > 0) {
          const next = created[0] as UserSettings;
          setSettings(next);
          writeCache(SETTINGS_CACHE_KEY, next);
        }
      }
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
    void fetchSettings();
  }, [fetchSettings]);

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
        const { data, error: updateError } = await insforge.database
          .from('user_settings')
          .update({
            ...patch,
            updated_at: optimistic.updated_at,
          })
          .eq('id', settings.id)
          .select();

        if (updateError) {
          throw updateError;
        }
        if (data && data.length > 0) {
          const saved = data[0] as UserSettings;
          setSettings(saved);
          writeCache(SETTINGS_CACHE_KEY, saved);
        }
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
