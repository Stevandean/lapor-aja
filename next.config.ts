import type { NextConfig } from "next";
import { PHASE_PRODUCTION_BUILD } from "next/constants";

// Shared hosting (Hostinger) membatasi jumlah proses/thread per akun, tapi
// server build-nya melaporkan puluhan CPU. Tanpa batasan, `next build`
// membuka satu worker per CPU dan tiap worker memuat compiler Rust (SWC) yang
// juga membuat thread per CPU — build gagal dengan "Resource temporarily
// unavailable (os error 11)". Batasan ini hanya berlaku saat `next build`;
// `next dev` tidak terpengaruh.
function limitBuildParallelism() {
  process.env.TOKIO_WORKER_THREADS ??= "2";
  process.env.RAYON_NUM_THREADS ??= "2";
}

const buildOnlyExperimental: NextConfig["experimental"] = {
  cpus: 1,
  workerThreads: false,
};

const baseConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "vehzsvnozhnsbflnbhdh.supabase.co",
        pathname: "/storage/v1/object/sign/report-photos/**",
      },
      {
        protocol: "https",
        hostname: "vehzsvnozhnsbflnbhdh.supabase.co",
        pathname: "/storage/v1/object/sign/verification-photos/**",
      },
      {
        protocol: "https",
        hostname: "vehzsvnozhnsbflnbhdh.supabase.co",
        pathname: "/storage/v1/object/sign/progress-photos/**",
      },
      {
        protocol: "https",
        hostname: "vehzsvnozhnsbflnbhdh.supabase.co",
        pathname: "/storage/v1/object/sign/profile-avatars/**",
      },
    ],
  },
};

export default function nextConfig(phase: string): NextConfig {
  const serverActions = { bodySizeLimit: "60mb" as const };

  if (phase !== PHASE_PRODUCTION_BUILD) {
    return { ...baseConfig, experimental: { serverActions } };
  }

  limitBuildParallelism();

  return {
    ...baseConfig,
    experimental: { serverActions, ...buildOnlyExperimental },
  };
}
