import 'server-only';
import { randomBytes } from 'node:crypto';
import { db, BUCKET } from './db';

const TIPOS: Record<string, { ext: string; max: number }> = {
  'image/jpeg': { ext: 'jpg', max: 5e6 }, 'image/png': { ext: 'png', max: 5e6 }, 'image/webp': { ext: 'webp', max: 5e6 },
  'video/mp4': { ext: 'mp4', max: 6e6 }, 'video/webm': { ext: 'webm', max: 6e6 },
  'model/gltf-binary': { ext: 'glb', max: 4e6 }, 'application/octet-stream': { ext: 'glb', max: 4e6 },
};

/** Sobe um arquivo para o Storage e devolve a URL pública. Devolve null se não veio arquivo. */
export async function subirArquivo(lojaId: string, f: FormDataEntryValue | null, aceitar: ('imagem' | 'video' | '3d')[]): Promise<string | null> {
  if (!f || typeof f === 'string' || f.size === 0) return null;
  let tipo = f.type;
  if (f.name?.toLowerCase().endsWith('.glb')) tipo = 'model/gltf-binary';
  const t = TIPOS[tipo];
  const grupo = tipo.startsWith('image/') ? 'imagem' : tipo.startsWith('video/') ? 'video' : '3d';
  if (!t || !aceitar.includes(grupo)) throw new Error('Formato de arquivo não aceito.');
  if (f.size > t.max) throw new Error(`Arquivo grande demais (máximo ${Math.round(t.max / 1e6)} MB).`);
  const caminho = `lojas/${lojaId}/${Date.now().toString(36)}-${randomBytes(4).toString('hex')}.${t.ext}`;
  const { error } = await db().storage.from(BUCKET).upload(caminho, Buffer.from(await f.arrayBuffer()), { contentType: tipo, upsert: false, cacheControl: '31536000' });
  if (error) throw new Error('Não foi possível enviar o arquivo.');
  return db().storage.from(BUCKET).getPublicUrl(caminho).data.publicUrl;
}
