export async function hasVoiceUploadConsent(
  url: string, key: string, userId: string, fetchFn: (url: string, init: RequestInit) => Promise<Response>,
): Promise<boolean> {
  const query = new URLSearchParams({ select: 'voice_upload_consent_at', id: 'eq.' + userId, limit: '1' });
  try {
    const response = await fetchFn(url + '/rest/v1/profiles?' + query, {
      headers: { apikey: key, Authorization: 'Bearer ' + key }, signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return false;
    const rows = await response.json();
    const consent = Array.isArray(rows) && rows[0]?.voice_upload_consent_at;
    return typeof consent === 'string' && Number.isFinite(Date.parse(consent));
  } catch { return false; }
}
