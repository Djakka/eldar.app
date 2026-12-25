import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { File } from "expo-file-system";
import { Platform } from "react-native";

export const MAX_ALBUM_SIZE = 10;

export async function preparePickedAsset(asset: ImagePicker.ImagePickerAsset) {
  const video = asset.type === "video" || asset.mimeType?.startsWith("video/");
  if (video || Platform.OS === "web") return asset;
  const context = ImageManipulator.manipulate(asset.uri);
  if (Math.max(asset.width || 0, asset.height || 0) > 2560) {
    context.resize(
      asset.width >= asset.height ? { width: 2560 } : { height: 2560 },
    );
  }
  const image = await context.renderAsync();
  try {
    const saved = await image.saveAsync({
      format: SaveFormat.JPEG,
      compress: 0.85,
    });
    return {
      ...asset,
      uri: saved.uri,
      width: saved.width,
      height: saved.height,
      type: "image" as const,
      fileName: "photo.jpg",
      mimeType: "image/jpeg",
      file: undefined,
      fileSize: new File(saved.uri).size,
    };
  } finally {
    image.release();
    context.release();
  }
}

export async function appendMedia(
  form: FormData,
  field: string,
  asset: ImagePicker.ImagePickerAsset,
) {
  const video = asset.type === "video" || asset.mimeType?.startsWith("video/");
  const name = asset.fileName || (video ? "video.mp4" : "photo.jpg");
  if (Platform.OS === "web") {
    form.append(
      field,
      asset.file || (await (await fetch(asset.uri)).blob()),
      name,
    );
  } else {
    form.append(field, {
      uri: asset.uri,
      name,
      type: asset.mimeType || (video ? "video/mp4" : "image/jpeg"),
    } as unknown as Blob);
  }
}

export async function chooseLibrary(
  options: ImagePicker.ImagePickerOptions = {},
) {
  return ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images", "videos"],
    allowsEditing: false,
    quality: 1,
    preferredAssetRepresentationMode:
      ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
    ...options,
  });
}
