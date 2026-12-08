import { jpgToPdf } from "./jpgToPdf";

export {
  MARGIN_PRESETS_MM,
  PAGE_SIZES_PT,
  computeDrawBox,
  resolvePageSize,
  toPoints,
  type ImageFitMode,
  type ImageOrientation,
  type ImagePageSize,
  type JpgToPdfOptions as PngToPdfOptions,
} from "./jpgToPdf";

/** PNG-specific name for the shared lossless image-to-PDF converter. */
export const pngToPdf = jpgToPdf;
