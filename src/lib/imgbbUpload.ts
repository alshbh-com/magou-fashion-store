// ImgBB upload helper - returns hosted image URL
const IMGBB_API_KEY = "2ab2a8ea4a6e2b1b4f3df5591062ff75";

export async function uploadImageToImgbb(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("اختر ملف صورة");
  if (file.size > 15 * 1024 * 1024) throw new Error("حجم الصورة يتجاوز 15 ميجابايت");
  let upload = file;
  if (["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    const image = await createImageBitmap(file);
    try {
      const ratio = Math.min(1, 1600 / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * ratio)); canvas.height = Math.max(1, Math.round(image.height * ratio));
      const context = canvas.getContext("2d");
      if (context) {
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/webp", 0.82));
        if (blob && blob.type === "image/webp" && blob.size < file.size) upload = new File([blob], file.name.replace(/\.[^.]+$/, "") + ".webp", { type: "image/webp" });
      }
    } finally { image.close(); }
  }
  const formData = new FormData();
  formData.append("image", upload);

  const response = await fetch(
    `https://api.imgbb.com/1/upload?key=${IMGBB_API_KEY}`,
    {
      method: "POST",
      body: formData,
    }
  );

  if (!response.ok) {
    throw new Error(`ImgBB upload failed: ${response.status}`);
  }

  const data = await response.json();
  if (!data?.data?.url) {
    throw new Error("ImgBB لم يرجع رابط الصورة");
  }
  return data.data.url as string;
}

export async function uploadMultipleImagesToImgbb(files: File[]): Promise<string[]> {
  return Promise.all(files.map((f) => uploadImageToImgbb(f)));
}
