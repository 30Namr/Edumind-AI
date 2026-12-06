import { query, queryOne, type Queryable } from '../db';

/** Everything about a person that the API shows: the users row joined with their profile. */
const ACCOUNT_COLUMNS = `
  u.id, u.full_name, u.email, u.role, u.created_at,
  p.profile_image, p.education_level, p.learning_goal, p.preferred_language,
  p.class_or_semester, p.preferred_subjects, p.explanation_style, p.daily_study_goal_minutes,
  p.notifications_enabled, p.dark_mode, p.onboarding_completed, p.streak_days,
  p.total_study_minutes, p.last_active_date::text as last_active_date`;

export interface Account {
  id: string;
  fullName: string;
  email: string;
  role: 'student' | 'admin';
  createdAt: Date;
  profileImage: string | null;
  educationLevel: string;
  learningGoal: string;
  preferredLanguage: string;
  classOrSemester: string;
  preferredSubjects: string[];
  explanationStyle: string;
  dailyStudyGoalMinutes: number;
  notificationsEnabled: boolean;
  darkMode: boolean;
  onboardingCompleted: boolean;
  streakDays: number;
  totalStudyMinutes: number;
  lastActiveDate: string | null;
}

export interface Credentials {
  id: string;
  email: string;
  fullName: string;
  passwordHash: string;
  role: 'student' | 'admin';
  authProvider: 'local' | 'google';
  googleId: string | null;
  tokenVersion: number;
}

const CREDENTIAL_COLUMNS = 'id, email, full_name, password_hash, role, auth_provider, google_id, token_version';

export interface NewUser {
  fullName: string;
  email: string;
  passwordHash: string;
  authProvider?: 'local' | 'google';
  googleId?: string;
}

export interface NewProfile {
  educationLevel?: string;
  classOrSemester?: string;
  preferredSubjects?: string[];
  learningGoal?: string;
}

export const userModel = {
  /** Sign-in data (includes the password hash — never send this to the client). */
  findCredentialsByEmail: (email: string) =>
    queryOne<Credentials>(`select ${CREDENTIAL_COLUMNS} from users where email = $1`, [email]),

  findCredentialsByGoogleId: (googleId: string) =>
    queryOne<Credentials>(`select ${CREDENTIAL_COLUMNS} from users where google_id = $1`, [googleId]),

  /** Used on every authenticated request: is this token still valid for this user? */
  findAuthState: (id: string) =>
    queryOne<{ id: string; role: 'student' | 'admin'; tokenVersion: number }>(
      'select id, role, token_version from users where id = $1',
      [id]
    ),

  findAccount: (id: string, db?: Queryable) =>
    (db ?? { query }).query<Account>(`select ${ACCOUNT_COLUMNS} from users u left join user_profiles p on p.user_id = u.id where u.id = $1`, [id]).then((r) => r.rows[0]),

  /** Creates the user and their profile together (call inside a transaction). */
  async create(tx: Queryable, user: NewUser, profile: NewProfile = {}): Promise<string> {
    const { rows } = await tx.query<{ id: string }>(
      `insert into users (full_name, email, password_hash, auth_provider, google_id)
       values ($1, $2, $3, $4, $5) returning id`,
      [user.fullName, user.email, user.passwordHash, user.authProvider ?? 'local', user.googleId ?? null]
    );
    const id = rows[0].id;
    await tx.query(
      `insert into user_profiles (user_id, education_level, class_or_semester, preferred_subjects, learning_goal)
       values ($1, coalesce($2, 'Undergraduate'), coalesce($3, 'Semester 1'), $4::text[], coalesce($5, ''))`,
      [id, profile.educationLevel ?? null, profile.classOrSemester ?? null, profile.preferredSubjects ?? [], profile.learningGoal ?? null]
    );
    return id;
  },

  async updateFullName(id: string, fullName: string) {
    await query('update users set full_name = $2, updated_at = now() where id = $1', [id, fullName]);
  },

  /** Partial profile update: only the keys that are present are changed. */
  async updateProfile(id: string, patch: Record<string, unknown>) {
    const columns: Record<string, string> = {
      profileImage: 'profile_image',
      educationLevel: 'education_level',
      learningGoal: 'learning_goal',
      preferredLanguage: 'preferred_language',
      classOrSemester: 'class_or_semester',
      preferredSubjects: 'preferred_subjects',
      explanationStyle: 'explanation_style',
      dailyStudyGoalMinutes: 'daily_study_goal_minutes',
      notificationsEnabled: 'notifications_enabled',
      darkMode: 'dark_mode',
      onboardingCompleted: 'onboarding_completed',
    };
    const sets: string[] = [];
    const values: unknown[] = [id];
    for (const [key, column] of Object.entries(columns)) {
      if (patch[key] === undefined) continue;
      values.push(patch[key]);
      sets.push(`${column} = $${values.length}${Array.isArray(patch[key]) ? '::text[]' : ''}`);
    }
    if (sets.length === 0) return;
    await query(`update user_profiles set ${sets.join(', ')}, updated_at = now() where user_id = $1`, values);
  },

  /** Revokes every token issued so far (sign out everywhere). */
  async bumpTokenVersion(id: string): Promise<number> {
    const row = await queryOne<{ tokenVersion: number }>(
      'update users set token_version = token_version + 1, updated_at = now() where id = $1 returning token_version',
      [id]
    );
    return row?.tokenVersion ?? 0;
  },

  async setResetToken(id: string, tokenHash: string, expiresAt: Date) {
    await query('update users set reset_token_hash = $2, reset_token_expires_at = $3 where id = $1', [id, tokenHash, expiresAt]);
  },

  findByValidResetToken: (tokenHash: string) =>
    queryOne<{ id: string }>('select id from users where reset_token_hash = $1 and reset_token_expires_at > now()', [tokenHash]),

  /** New password: also clears the reset token and signs every old session out. */
  async setPassword(id: string, passwordHash: string) {
    await query(
      `update users set password_hash = $2, reset_token_hash = null, reset_token_expires_at = null,
              token_version = token_version + 1, updated_at = now() where id = $1`,
      [id, passwordHash]
    );
  },

  async linkGoogle(id: string, googleId: string) {
    await query('update users set google_id = $2, updated_at = now() where id = $1 and google_id is null', [id, googleId]);
  },

  async listStudents(): Promise<Account[]> {
    return (await query<Account>(`select ${ACCOUNT_COLUMNS} from users u left join user_profiles p on p.user_id = u.id where u.role = 'student' order by u.created_at desc limit 500`)).rows;
  },

  countStudents: async () => (await queryOne<{ n: number }>("select count(*)::int as n from users where role = 'student'"))!.n,
};
