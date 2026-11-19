import User from "../models/User.js";

export async function findOrCreateUser({ name, company, email }) {
  const normalizedEmail = email.trim().toLowerCase();
  const profile = { name: name.trim(), company: company.trim() };

  try {
    return await User.findOneAndUpdate(
      { email: normalizedEmail },
      { $set: profile },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    );
  } catch (error) {
    if (error.code !== 11000) {
      throw error;
    }

    const user = await User.findOneAndUpdate(
      { email: normalizedEmail },
      { $set: profile },
      { new: true, runValidators: true },
    );
    if (!user) {
      throw error;
    }
    return user;
  }
}
