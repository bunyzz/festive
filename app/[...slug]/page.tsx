import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import TreePage from "../page";
import { decodeGreetingSlug } from "@/lib/greeting";

export async function generateMetadata({
  params,
}: PageProps<"/[...slug]">): Promise<Metadata> {
  const { slug } = await params;
  const decoded = decodeGreetingSlug(slug.join("/"));

  if (!decoded) {
    return {
      title: "Merry Christmas",
      description: "A personalized Christmas tree greeting.",
    };
  }

  const { name, from, signOff } = decoded;  
  const title = from
    ? `Merry Christmas, ${name} — From ${from}`
    : `Merry Christmas, ${name}`;
  const description = from
    ? `${signOff || "From"} ${from} — A personalized Christmas tree greeting for ${name}.`
    : `A personalized Christmas tree greeting for ${name}.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
    },
    twitter: {
      card: "summary",
      title,
      description,
    },
  };
}

// Marks the route as dynamic so the per-greeting generateMetadata() can read params
async function DynamicMarker() {
  await connection();
  return null;
}

export default function GreetingPage() {
  return (
    <>
      <TreePage />
      <Suspense fallback={null}>
        <DynamicMarker />
      </Suspense>
    </>
  );
}
