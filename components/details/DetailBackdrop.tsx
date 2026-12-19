import Image from "next/image";

export function DetailBackdrop({ src }: { src: string | null }) {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-[-5] overflow-hidden"
    >
      {src && (
        <Image
          src={src}
          alt=""
          fill
          sizes="100vw"
          quality={50}
          className="object-cover object-[50%_22%] scale-105 blur-[4px] saturate-[0.9]"
        />
      )}

      <div className="absolute inset-0 bg-gradient-to-b from-base/45 via-base/70 to-base" />
      <div className="absolute inset-0 bg-gradient-to-r from-base/70 via-base/15 to-base/45" />
      <div className="absolute inset-0 bg-[radial-gradient(115%_90%_at_50%_38%,transparent_38%,var(--color-base)_100%)]" />
    </div>
  );
}
