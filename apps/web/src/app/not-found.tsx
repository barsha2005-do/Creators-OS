import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-md px-6 py-24">
      <h1 className="text-2xl">Nothing at this address</h1>
      <p className="text-muted mt-2">
        The page may have moved.{" "}
        <Link href="/" className="text-primary underline">
          Go to the start page
        </Link>
      </p>
    </main>
  );
}
