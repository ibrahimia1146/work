export type PlatformAuthProfile = {
  role?: string | null;
};

export function canLoadPlatformData(
  user: PlatformAuthProfile | null | undefined,
  loading: boolean
) {
  return !loading && user?.role === "platform_owner";
}
