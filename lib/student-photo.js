const MAX_STUDENT_PHOTO_SIZE = 1024 * 1024;

export function isValidStudentPhoto(photoUrl) {
  if (typeof photoUrl !== "string") {
    return false;
  }

  if (photoUrl === "") {
    return true;
  }

  const match = /^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(photoUrl);
  if (!match || match[1].length % 4 !== 0) {
    return false;
  }

  const imageData = Buffer.from(match[1], "base64");
  return imageData.length <= MAX_STUDENT_PHOTO_SIZE &&
    imageData.toString("base64") === match[1];
}
