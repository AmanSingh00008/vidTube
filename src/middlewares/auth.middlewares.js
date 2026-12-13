import jwt from "jsonwebtoken";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { User } from "../models/user.models.js";

export const verifyJWT = asyncHandler(async (req, _, next) => {
  const Token =
    req.cookies.accessToken ||
    req.header("Authorization")?.replace("Bearer ", "");

  if (!Token) {
    throw new ApiError(401, "Unauthorized");
  }

  let decodedToken;
  try {
    decodedToken = jwt.verify(Token, process.env.ACCESS_TOKEN_SECRET);
  } catch {
    throw new ApiError(401, "Invalid access token");
  }

  if (typeof decodedToken?._id !== "string" || !/^[a-f\d]{24}$/i.test(decodedToken._id)) {
    throw new ApiError(401, "Invalid access token");
  }

  const user = await User.findById(decodedToken._id).select("-password -refreshToken");

  if (!user) {
    throw new ApiError(401, "Unauthorized");
  }

  req.user = user;
  next();
});
