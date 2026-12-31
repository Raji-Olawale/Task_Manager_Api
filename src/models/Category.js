import mongoose from "mongoose";

const categorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      minlength: 2,
      maxlength: 50,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    isSystem: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true },
);

categorySchema.index(
  { owner: 1, name: 1 },
  { unique: true, partialFilterExpression: { owner: { $type: "objectId" } } },
);
categorySchema.index({ isSystem: 1 });

const Category = mongoose.model("Category", categorySchema);

export default Category;