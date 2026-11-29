import { useCallback, useEffect, useState } from 'react';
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

const DEFAULT_SETTINGS: UserSettingsPatch = {
  daily_calories_goal: 2200,
  daily_protein_goal: 150,
  daily_carbs_goal: 220,
  daily_fat_goal: 70,
  weekly_workout_goal: 4,
};

export function useSettings() {
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchSettings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data, error: fetchError } = await insforge.database
        .from('user_settings')
        .select('*')
        .limit(1);

      if (fetchError) {
        throw fetchError;
      }

      if (data && data.length > 0) {
        setSettings(data[0] as UserSettings);
      } else {
        const { data: created, error: insertError } = await insforge.database
          .from('user_settings')
          .insert([DEFAULT_SETTINGS])
          .select();

        if (insertError) {
          throw insertError;
        }
        if (created && created.length > 0) {
          setSettings(created[0] as UserSettings);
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
      setSaving(true);
      setError(null);
      try {
        const { data, error: updateError } = await insforge.database
          .from('user_settings')
          .update({
            ...patch,
            updated_at: new Date().toISOString(),
          })
          .eq('id', settings.id)
          .select();

        if (updateError) {
          throw updateError;
        }
        if (data && data.length > 0) {
          setSettings(data[0] as UserSettings);
        }
        return true;
      } catch (err) {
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
