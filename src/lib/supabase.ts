import { createClient } from '@supabase/supabase-js';

export const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || 'https://qnbtcoygumfibkdfxhdl.supabase.co';

export const SUPABASE_ANON_KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFuYnRjb3lndW1maWJrZGZ4aGRsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxMzg2NDcsImV4cCI6MjExMTcxNDY0N30.Qo13TCcNVAudQRQIbm0JzeFzdsy_eT-49p5eJyJS2Pc';

export const STORAGE_BUCKET = 'maple-products';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storageKey: 'maple_style_auth_v1',
  },
});

export async function loginAdminWithUsernameOrEmail(loginInput: string, password: string) {
  const cleanLogin = loginInput.trim();
  if (!cleanLogin || !password) {
    throw new Error('Ingresa tu usuario y contraseña.');
  }

  let emailToUse = cleanLogin;
  if (!cleanLogin.includes('@')) {
    const { data: resolved, error: rpcErr } = await supabase.rpc('resolve_admin_login_email', {
      p_login: cleanLogin,
    });
    if (!rpcErr && resolved && typeof resolved === 'string') {
      emailToUse = resolved;
    } else if (cleanLogin.toLowerCase() === 'salet') {
      emailToUse = 'salet@maplestyle.store';
    } else {
      throw new Error('Usuario administrador no reconocido.');
    }
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: emailToUse,
    password,
  });

  if (error || !data.user) {
    throw new Error('Usuario o contraseña incorrectos.');
  }

  const { data: adminRow } = await supabase
    .from('admin_users')
    .select('username, email, role')
    .eq('user_id', data.user.id)
    .maybeSingle();

  if (!adminRow) {
    await supabase.auth.signOut();
    throw new Error('Esta cuenta no tiene permisos de administrador.');
  }

  return { user: data.user, admin: adminRow };
}

/**
 * Convierte cualquier imagen subida desde móvil o PC a WebP nítido y ligero antes de enviarla a Supabase Storage.
 */
export async function optimizeImageToWebP(file: File, maxDim = 1200, quality = 0.86): Promise<Blob> {
  if (typeof document === 'undefined') return file;
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const ratio = Math.min(maxDim / width, maxDim / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else resolve(file);
        },
        'image/webp',
        quality
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('No se pudo procesar la imagen seleccionada.'));
    };
    img.src = objectUrl;
  });
}

export async function uploadProductImage(file: File, skuPrefix = 'MAP'): Promise<{ publicUrl: string; storagePath: string }> {
  const webpBlob = await optimizeImageToWebP(file);
  const cleanPrefix = skuPrefix.replace(/[^a-zA-Z0-9_-]/g, '').toUpperCase() || 'MAP';
  const uniqueName = `uploads/${cleanPrefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.webp`;

  const { error } = await supabase.storage.from(STORAGE_BUCKET).upload(uniqueName, webpBlob, {
    contentType: 'image/webp',
    upsert: true,
  });

  if (error) {
    throw new Error(`Error al subir imagen: ${error.message}`);
  }

  const { data } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(uniqueName);
  return {
    publicUrl: data.publicUrl,
    storagePath: uniqueName,
  };
}
