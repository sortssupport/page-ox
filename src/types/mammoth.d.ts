declare module "mammoth" {
  interface MammothImage {
    contentType: string;
    read(encoding: "base64"): Promise<string>;
  }

  interface MammothResult {
    value: string;
    messages: { type: "warning" | "error"; message: string }[];
  }

  interface MammothApi {
    convertToHtml(
      input: { arrayBuffer: ArrayBuffer } | { buffer: Uint8Array },
      options?: {
        convertImage?: (image: MammothImage) => Promise<{ src: string }>;
      },
    ): Promise<MammothResult>;
    images: {
      imgElement(converter: (image: MammothImage) => Promise<{ src: string }>): (
        image: MammothImage,
      ) => Promise<{ src: string }>;
    };
  }

  const mammoth: MammothApi;
  export default mammoth;
}
