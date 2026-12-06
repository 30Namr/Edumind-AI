import { query, type Queryable } from '../db';

export interface AchievementRow {
  code: string;
  title: string;
  description: string;
  unlockedAt: Date;
}

export const achievementModel = {
  /** Unlocks a badge once; asking again is harmless. */
  async unlock(userId: string, code: string, title: string, description: string, db?: Queryable): Promise<void> {
    await (db ?? { query }).query(
      'insert into achievements (user_id, code, title, description) values ($1, $2, $3, $4) on conflict (user_id, code) do nothing',
      [userId, code, title, description]
    );
  },

  listForUser: async (userId: string) =>
    (await query<AchievementRow>('select code, title, description, unlocked_at from achievements where user_id = $1', [userId])).rows,
};
