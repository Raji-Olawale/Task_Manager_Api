import User from "../models/User.js";

export function createProfileService({ UserModel = User } = {}) {
  return async function updateProfile({ userId, displayName }) {
    const user = await UserModel.findByIdAndUpdate(
      userId,
      { displayName },
      { new: true, runValidators: true },
    ).select("_id email role displayName");

    if (!user) {
      const error = new Error("User not found");
      error.statusCode = 404;
      throw error;
    }

    return {
      id: user._id.toString(),
      email: user.email,
      role: user.role,
      displayName: user.displayName,
    };
  };
}

export const updateProfile = createProfileService();