"use client";

import { useCallback, type ImgHTMLAttributes } from "react";

type BlobImageProps = Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> & { blob: Blob };

/**
 * <img> for a Blob/File. The object URL is created when the element mounts and revoked when it
 * unmounts or the blob changes (React 19 ref cleanup), so no state or effect is needed.
 */
export function BlobImage({ blob, alt = "", ...props }: BlobImageProps) {
  const attach = useCallback(
    (element: HTMLImageElement | null) => {
      if (!element) return;
      const url = URL.createObjectURL(blob);
      element.src = url;
      return () => URL.revokeObjectURL(url);
    },
    [blob],
  );
  // eslint-disable-next-line @next/next/no-img-element -- blob: URL previews cannot use next/image
  return <img ref={attach} alt={alt} {...props} />;
}
