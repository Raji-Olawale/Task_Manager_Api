import { describe, expect, jest, test } from "@jest/globals";
import { createProfileService } from "../src/services/profileService.js";

describe("profile service", () => {
  test("updates by authenticated ID and returns only safe fields", async () => {
    const updatedUser = {
      _id: { toString: () => "user-123" },
      email: "person@example.com",
      role: "user",
      displayName: "Person",
    };
    const select = jest.fn().mockResolvedValue(updatedUser);
    const UserModel = { findByIdAndUpdate: jest.fn().mockReturnValue({ select }) };
    const updateProfile = createProfileService({ UserModel });

    const result = await updateProfile({ userId: "user-123", displayName: "Person" });

    expect(UserModel.findByIdAndUpdate).toHaveBeenCalledWith(
      "user-123",
      { displayName: "Person" },
      { new: true, runValidators: true },
    );
    expect(select).toHaveBeenCalledWith("_id email role displayName");
    expect(result).toEqual({
      id: "user-123",
      email: "person@example.com",
      role: "user",
      displayName: "Person",
    });
  });
});