// Integración cliente con Google Drive API v3 + Google Identity Services (OAuth 2.0, ámbito drive.file)
// Permite sincronizar automáticamente un archivo único `Finance Manager/finance_manager_data.json` entre PC y móvil.

const GDRIVE_CFG_STORAGE_KEY = 'finance_manager_gdrive_cfg_v1';
const GDRIVE_SESSION_STORAGE_KEY = 'finance_manager_gdrive_session_v1';
const GDRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
const GDRIVE_FOLDER_NAME = 'Finance Manager';
const GDRIVE_FILE_NAME = 'finance_manager_data.json';
const GDRIVE_GIS_SRC = 'https://accounts.google.com/gsi/client';

function loadPersistedGdriveSession() {
  try {
    if (typeof localStorage === 'undefined') return { accessToken: null, expiresAt: 0, clientId: '' };
    const raw = localStorage.getItem(GDRIVE_SESSION_STORAGE_KEY);
    if (!raw) return { accessToken: null, expiresAt: 0, clientId: '' };
    const parsed = JSON.parse(raw);
    if (parsed?.accessToken && Number(parsed.expiresAt) > Date.now() + 45000) {
      return {
        accessToken: String(parsed.accessToken),
        expiresAt: Number(parsed.expiresAt),
        clientId: String(parsed.clientId || '')
      };
    }
  } catch {
    // Ignorar error de almacenamiento
  }
  return { accessToken: null, expiresAt: 0, clientId: '' };
}

function savePersistedGdriveSession(state) {
  try {
    if (typeof localStorage === 'undefined') return;
    if (state?.accessToken && state.expiresAt > Date.now() + 45000) {
      localStorage.setItem(GDRIVE_SESSION_STORAGE_KEY, JSON.stringify(state));
    } else {
      localStorage.removeItem(GDRIVE_SESSION_STORAGE_KEY);
    }
  } catch {
    // Ignorar restricción de cuota
  }
}

let gdriveTokenState = loadPersistedGdriveSession();

let gdriveGisLoadPromise = null;

export function getGdriveOriginInfo() {
  if (typeof window === 'undefined' || !window.location) {
    return { origin: '', protocol: '', isSupported: false, isFileProtocol: false };
  }
  const protocol = window.location.protocol || '';
  const origin = window.location.origin && window.location.origin !== 'null' ? window.location.origin : '';
  const isFileProtocol = protocol === 'file:';
  const isSupported = (protocol === 'https:' || protocol === 'http:') && Boolean(origin);
  return { origin, protocol, isSupported, isFileProtocol };
}

function readClientIdFromUrlOrGlobal() {
  if (typeof window === 'undefined') return '';
  if (typeof window.FINANCE_MANAGER_GDRIVE_CLIENT_ID === 'string' && window.FINANCE_MANAGER_GDRIVE_CLIENT_ID.trim()) {
    return window.FINANCE_MANAGER_GDRIVE_CLIENT_ID.trim();
  }
  try {
    const params = new URLSearchParams(window.location.search || '');
    const fromQuery = params.get('gdrive_client_id');
    if (fromQuery && fromQuery.trim()) return fromQuery.trim();
  } catch {
    // Ignorar URL inválida
  }
  return '';
}

export function loadGdriveConfig() {
  const defaults = {
    clientId: '',
    autoSync: true,
    fileId: null,
    folderId: null,
    lastSyncAt: null,
    lastRemoteUpdatedAt: null,
    userEmail: '',
    userName: ''
  };
  let stored = {};
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(GDRIVE_CFG_STORAGE_KEY);
      if (raw) stored = JSON.parse(raw) || {};
    }
  } catch {
    stored = {};
  }
  const merged = { ...defaults, ...stored };
  const fromUrl = readClientIdFromUrlOrGlobal();
  if (fromUrl && !merged.clientId) {
    merged.clientId = fromUrl;
    saveGdriveConfig(merged);
  }
  return merged;
}

export function saveGdriveConfig(cfg) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(GDRIVE_CFG_STORAGE_KEY, JSON.stringify(cfg));
    }
  } catch {
    // Ignorar restricción de cuota
  }
  return cfg;
}

export function hasValidGdriveToken() {
  return Boolean(gdriveTokenState.accessToken) && Date.now() < gdriveTokenState.expiresAt - 45000;
}

export function getActiveGdriveToken() {
  return hasValidGdriveToken() ? gdriveTokenState.accessToken : null;
}

export function clearGdriveSessionToken() {
  const token = gdriveTokenState.accessToken;
  gdriveTokenState = { accessToken: null, expiresAt: 0, clientId: '' };
  savePersistedGdriveSession(gdriveTokenState);
  try {
    if (token && typeof window !== 'undefined' && window.google?.accounts?.oauth2?.revoke) {
      window.google.accounts.oauth2.revoke(token, () => {});
    }
  } catch {
    // Silencioso
  }
}

export function ensureGisLoaded() {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(new Error('Google Identity Services solo está disponible en el navegador.'));
  }
  if (window.google?.accounts?.oauth2?.initTokenClient) {
    return Promise.resolve(window.google.accounts.oauth2);
  }
  if (gdriveGisLoadPromise) return gdriveGisLoadPromise;

  gdriveGisLoadPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${GDRIVE_GIS_SRC}"]`);
    if (existing) {
      existing.addEventListener('load', () => {
        if (window.google?.accounts?.oauth2?.initTokenClient) resolve(window.google.accounts.oauth2);
        else reject(new Error('Google Identity Services no se inicializó correctamente.'));
      });
      existing.addEventListener('error', () => reject(new Error('No se pudo cargar Google Identity Services (verifica tu conexión).')));
      return;
    }

    const script = document.createElement('script');
    script.src = GDRIVE_GIS_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if (window.google?.accounts?.oauth2?.initTokenClient) {
        resolve(window.google.accounts.oauth2);
      } else {
        gdriveGisLoadPromise = null;
        reject(new Error('Google Identity Services se cargó pero oauth2 no está disponible.'));
      }
    };
    script.onerror = () => {
      gdriveGisLoadPromise = null;
      reject(new Error('No se pudo descargar el SDK de Google Sign-In. Comprueba tu conexión a internet.'));
    };
    document.head.appendChild(script);
  });

  return gdriveGisLoadPromise;
}

export async function requestGdriveAccessToken(clientId, { prompt = '' } = {}) {
  const cleanId = String(clientId || '').trim();
  if (!cleanId) {
    throw new Error('Introduce tu Google OAuth Client ID antes de conectar.');
  }
  const originInfo = getGdriveOriginInfo();
  if (!originInfo.isSupported) {
    throw new Error(
      'Google OAuth requiere abrir Finance Manager desde una dirección https:// (o http://localhost). No funciona desde file://.'
    );
  }

  if (hasValidGdriveToken() && gdriveTokenState.clientId === cleanId && prompt !== 'select_account' && prompt !== 'consent') {
    return gdriveTokenState.accessToken;
  }

  const oauth2 = await ensureGisLoaded();
  const savedEmail = loadGdriveConfig().userEmail || '';

  return new Promise((resolve, reject) => {
    try {
      const tokenClient = oauth2.initTokenClient({
        client_id: cleanId,
        scope: GDRIVE_SCOPE,
        ...(savedEmail ? { hint: savedEmail } : {}),
        callback: (resp) => {
          if (!resp || resp.error) {
            const detail = resp?.error_description || resp?.error || 'Autorización cancelada o rechazada.';
            reject(new Error(`Error de autenticación Google: ${detail}`));
            return;
          }
          const expiresInSec = Number(resp.expires_in) || 3500;
          gdriveTokenState = {
            accessToken: resp.access_token,
            expiresAt: Date.now() + expiresInSec * 1000,
            clientId: cleanId
          };
          savePersistedGdriveSession(gdriveTokenState);
          resolve(resp.access_token);
        },
        error_callback: (err) => {
          const reason = err?.type === 'popup_closed'
            ? 'Ventana de inicio de sesión cerrada antes de completar.'
            : err?.type === 'popup_failed_to_open'
            ? 'El navegador bloqueó la ventana emergente de Google. Permite popups para este sitio.'
            : (err?.message || 'Error en el flujo de inicio de sesión de Google.');
          reject(new Error(reason));
        }
      });

      tokenClient.requestAccessToken({ prompt, ...(savedEmail ? { login_hint: savedEmail } : {}) });
    } catch (err) {
      reject(err);
    }
  });
}

async function gdriveFetchJson(url, token, options = {}) {
  const headers = {
    Authorization: `Bearer ${token}`,
    ...(options.headers || {})
  };
  const res = await fetch(url, { ...options, headers });
  if (res.status === 401) {
    gdriveTokenState.accessToken = null;
    gdriveTokenState.expiresAt = 0;
    savePersistedGdriveSession(gdriveTokenState);
    throw new Error('Sesión de Google Drive expirada. Pulsa "Conectar / Reconectar" para continuar.');
  }
  if (!res.ok) {
    let errMsg = `Google Drive HTTP ${res.status}`;
    try {
      const errJson = await res.json();
      if (errJson?.error?.message) errMsg = errJson.error.message;
    } catch {
      // ignorar
    }
    const e = new Error(errMsg);
    e.status = res.status;
    throw e;
  }
  return res.json();
}

export async function fetchGdriveUserProfile(token) {
  try {
    const res = await gdriveFetchJson(
      'https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress)',
      token
    );
    return {
      userName: res?.user?.displayName || '',
      userEmail: res?.user?.emailAddress || ''
    };
  } catch {
    return { userName: '', userEmail: '' };
  }
}

export async function findOrCreateGdriveFolder(token, cachedFolderId = null) {
  if (cachedFolderId) {
    try {
      const meta = await gdriveFetchJson(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(cachedFolderId)}?fields=id,name,trashed`,
        token
      );
      if (meta && meta.id && !meta.trashed) return meta.id;
    } catch {
      // Buscar por nombre si la caché ya no existe
    }
  }

  const q = encodeURIComponent(
    `name = '${GDRIVE_FOLDER_NAME}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
  );
  const list = await gdriveFetchJson(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)&spaces=drive&pageSize=5`,
    token
  );
  if (Array.isArray(list?.files) && list.files.length > 0) {
    return list.files[0].id;
  }

  const created = await gdriveFetchJson('https://www.googleapis.com/drive/v3/files?fields=id,name', token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=UTF-8' },
    body: JSON.stringify({
      name: GDRIVE_FOLDER_NAME,
      mimeType: 'application/vnd.google-apps.folder'
    })
  });
  return created.id;
}

export async function findGdriveDataFile(token, { cachedFileId = null, folderId = null } = {}) {
  if (cachedFileId) {
    try {
      const meta = await gdriveFetchJson(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(cachedFileId)}?fields=id,name,modifiedTime,trashed`,
        token
      );
      if (meta && meta.id && !meta.trashed) return meta;
    } catch {
      // Buscar por nombre
    }
  }

  const qParts = [`name = '${GDRIVE_FILE_NAME}'`, 'trashed = false'];
  if (folderId) qParts.push(`'${folderId}' in parents`);
  const q = encodeURIComponent(qParts.join(' and '));
  const list = await gdriveFetchJson(
    `https://www.googleapis.com/drive/v3/files?q=${q}&orderBy=modifiedTime desc&fields=files(id,name,modifiedTime)&spaces=drive&pageSize=5`,
    token
  );
  if (Array.isArray(list?.files) && list.files.length > 0) {
    return list.files[0];
  }

  // Segundo intento global por nombre (si el usuario movió el archivo fuera de la carpeta)
  if (folderId) {
    const qAny = encodeURIComponent(`name = '${GDRIVE_FILE_NAME}' and trashed = false`);
    const listAny = await gdriveFetchJson(
      `https://www.googleapis.com/drive/v3/files?q=${qAny}&orderBy=modifiedTime desc&fields=files(id,name,modifiedTime)&spaces=drive&pageSize=5`,
      token
    );
    if (Array.isArray(listAny?.files) && listAny.files.length > 0) {
      return listAny.files[0];
    }
  }
  return null;
}

export async function downloadGdrivePortfolio(token, fileId) {
  return gdriveFetchJson(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    token
  );
}

export async function uploadGdrivePortfolio(token, { fileId = null, folderId = null, payload }) {
  const jsonText = JSON.stringify(payload, null, 2);

  if (fileId) {
    try {
      return await gdriveFetchJson(
        `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(fileId)}?uploadType=media&fields=id,name,modifiedTime`,
        token,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json; charset=UTF-8' },
          body: jsonText
        }
      );
    } catch (err) {
      if (err.status !== 404) throw err;
      // Si el archivo fue borrado manualmente en Drive, recrearlo abajo
    }
  }

  const targetFolderId = folderId || (await findOrCreateGdriveFolder(token));
  const boundary = 'fm_gdrive_boundary_' + Math.random().toString(36).slice(2);
  const metadata = {
    name: GDRIVE_FILE_NAME,
    mimeType: 'application/json',
    parents: [targetFolderId]
  };

  const multipartBody =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${jsonText}\r\n` +
    `--${boundary}--`;

  return gdriveFetchJson(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,modifiedTime',
    token,
    {
      method: 'POST',
      headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
      body: multipartBody
    }
  );
}

/**
 * Decide la dirección segura de sincronización inicial al conectar Google Drive.
 * Devuelve: 'UPLOAD' | 'DOWNLOAD' | 'CONFLICT' | 'IN_SYNC'
 */
export function evaluateGdriveSyncDirection({ localData, remoteData, lastSyncAt }) {
  if (!remoteData || !remoteData.meta) return 'UPLOAD';

  const localHasChanges = Boolean(localData?.meta?.hasUserChanges);
  const localTs = localData?.meta?.updatedAt ? Date.parse(localData.meta.updatedAt) : 0;
  const remoteTs = remoteData?.meta?.updatedAt ? Date.parse(remoteData.meta.updatedAt) : 0;
  const lastSyncTs = lastSyncAt ? Date.parse(lastSyncAt) : 0;

  // Dispositivo nuevo / sin cambios locales -> descargar siempre lo de Google Drive
  if (!localHasChanges) return 'DOWNLOAD';

  // Si coinciden en marca de tiempo (tolerancia 1,5s) -> ya sincronizado
  if (localTs > 0 && remoteTs > 0 && Math.abs(localTs - remoteTs) <= 1500) {
    return 'IN_SYNC';
  }

  // Si ambos se modificaron desde la última sincronización -> pedir confirmación explícita al usuario
  if (lastSyncTs > 0 && localTs > lastSyncTs + 1500 && remoteTs > lastSyncTs + 1500) {
    return 'CONFLICT';
  }

  if (remoteTs > localTs) return 'DOWNLOAD';
  if (localTs > remoteTs) return 'UPLOAD';
  return 'IN_SYNC';
}

export function buildGdriveShareableSetupUrl(clientId) {
  const info = getGdriveOriginInfo();
  const cleanId = String(clientId || '').trim();
  if (!info.isSupported || !cleanId) return '';
  try {
    const url = new URL(window.location.href);
    url.searchParams.set('gdrive_client_id', cleanId);
    return url.toString();
  } catch {
    return '';
  }
}

export { GDRIVE_FOLDER_NAME, GDRIVE_FILE_NAME };
