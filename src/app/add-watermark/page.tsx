import { redirect } from "next/navigation";

/** Legacy path — canonical tool lives at /add-watermark-to-pdf. */
export default function LegacyAddWatermarkPage() {
  redirect("/add-watermark-to-pdf");
}
