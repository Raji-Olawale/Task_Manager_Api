import { describe, expect, test } from "@jest/globals";
import Category from "../src/models/Category.js";

describe("Category model", () => {
  test("scopes unique name index to custom categories with an owner", () => {
    const ownerNameIndex = Category.schema.indexes().find(([fields]) => (
      fields.owner === 1 && fields.name === 1
    ));

    expect(ownerNameIndex[1]).toMatchObject({
      unique: true,
      partialFilterExpression: { owner: { $type: "objectId" } },
    });
  });

  test("allows system categories without an owner", () => {
    const category = new Category({ name: "work", isSystem: true });

    expect(category.owner).toBeNull();
    expect(category.isSystem).toBe(true);
  });
});
