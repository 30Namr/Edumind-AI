import bcrypt from 'bcryptjs';

export async function hashPassword(plain: string): Promise<string> {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(plain, salt);
}

export async function comparePassword(plain: string, hashed: string): Promise<boolean> {
  return bcrypt.compare(plain, hashed);
}

// Compared against when an email is unknown, so "no such user" and "wrong password"
// take the same time and can't be told apart by response timing.
export const DUMMY_PASSWORD_HASH = bcrypt.hashSync('edumind-timing-equaliser', 10);
