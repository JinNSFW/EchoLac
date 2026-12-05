const { fail } = require('./store.cjs');
const { configJs } = require('../env.cjs');

const SDK = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.0/dist/umd/supabase.js';
const SRI = 'sha384-uteMfOloLDGt042uDz+xHGF3ym63/WQ6rFq7murQRG8Ih7QrXGEGNtWd8688sb4O';

function authoringCloud(config, request = fetch) {
  if (!config?.supabaseUrl || !config.supabaseKey) throw new Error('Chưa có SUPABASE_URL và SUPABASE_PUBLISHABLE_KEY.');
  const configScript = configJs({ ...config, authoringCloud: true });
  async function rpc(name, token, args) {
    if (!/^Bearer [\w.-]+$/.test(token || '')) fail('SIGN_IN', 'Đăng nhập Supabase và xác thực hai bước.', 401);
    let response, result;
    try {
      response = await request(config.supabaseUrl + '/rest/v1/rpc/' + name, {
        method: 'POST', signal: AbortSignal.timeout(15000),
        headers: { apikey: config.supabaseKey, Authorization: token, 'Content-Type': 'application/json' },
        body: JSON.stringify(args || {}),
      });
      result = await response.json();
    } catch { fail('SUPABASE_UNAVAILABLE', 'Không kết nối được Supabase.', 503); }
    if (response.ok) return result;
    if (result?.code === '40001') fail('REVISION_CONFLICT', 'Dữ liệu đã được cập nhật ở máy khác. Hãy tải lại trước khi thử lại.', 409);
    if (response.status === 401 || response.status === 403) fail('ADMIN_REQUIRED', 'Cần tài khoản Admin và phiên MFA còn hiệu lực.', response.status);
    if (result?.code === 'PGRST202' || response.status === 404) fail('CLOUD_SETUP', 'Supabase chưa có migration biên soạn.', 503);
    if (result?.code === '22023') fail('CLOUD_VALIDATION', 'Supabase từ chối dữ liệu biên soạn.', 422);
    fail('SUPABASE_UNAVAILABLE', 'Supabase không lưu được thay đổi.', 503);
  }
  return {
    config, configScript,
    scripts: `<script defer src="${SDK}" integrity="${SRI}" crossorigin="anonymous"></script><script defer src="config.js"></script><script defer src="cloud-auth.js"></script>`,
    read: token => rpc('landmark_authoring_read', token),
    save: (token, revision, state, catalog) => rpc('landmark_authoring_save', token, {
      p_expected: revision, p_state: state, p_catalog: catalog || null,
    }),
  };
}

module.exports = { authoringCloud, SDK };
