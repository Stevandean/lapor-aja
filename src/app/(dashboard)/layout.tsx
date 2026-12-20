import { DashboardShell } from "@/src/components/layout/DashboardShell";
import { getNavbarNotifications } from "@/src/features/notifications/queries";
import { getProfile } from "@/src/lib/auth/getProfile";
import { redirect } from "next/navigation";
import { ROUTES } from "@/src/lib/constants/routes";

// Semua halaman dashboard bergantung pada sesi login dan data terbaru. Tanpa
// ini `next build` tetap mencoba prerender halaman dan query database-nya,
// sehingga build gagal kalau database belum bisa dihubungi.
export const dynamic = "force-dynamic";

function toDisplayUrl(filePath: string | null | undefined) {
  return filePath && filePath.startsWith("/") ? filePath : null;
}

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await getProfile();

  if (!profile) {
    redirect(ROUTES.LOGIN);
  }

  const notifications = await getNavbarNotifications(profile.id);
  const avatarSignedUrl = toDisplayUrl(profile.avatar_url);

  return (
    <DashboardShell
      profile={{ ...profile, avatar_signed_url: avatarSignedUrl }}
      notifications={notifications}
    >
      {children}
    </DashboardShell>
  );
}
