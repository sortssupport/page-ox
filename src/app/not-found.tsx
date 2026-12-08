import Link from "next/link";
import { Button } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <div className="container-page flex flex-col items-center justify-center py-24 text-center">
      <p className="text-sm font-semibold tracking-wide text-blue uppercase">404</p>
      <h1 className="mt-3 text-3xl font-extrabold text-navy sm:text-4xl">Page not found</h1>
      <p className="mt-3 max-w-md text-muted">
        That page does not exist. Head back home or browse every free PDF tool.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Button href="/">Go home</Button>
        <Button href="/tools" variant="outline">
          All PDF tools
        </Button>
        <Link href="/compress-pdf" className="text-sm font-semibold text-blue hover:underline">
          Compress PDF
        </Link>
      </div>
    </div>
  );
}
