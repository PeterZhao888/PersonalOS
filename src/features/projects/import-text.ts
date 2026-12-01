export const maxProjectBytes = 2 * 1024 * 1024

export async function readProjectFile(file: Pick<File, 'name' | 'size' | 'arrayBuffer'>) {
  if (!/\.(md|markdown|txt)$/i.test(file.name)) throw new Error('请选择 Markdown 或 TXT 文件。')
  return readLocalText(file)
}

export async function readLocalText(file: Pick<File, 'size' | 'arrayBuffer'>) {
  if (file.size > maxProjectBytes) throw new Error('导入文件大小上限为 2 MiB。')
  const bytes = new Uint8Array(await file.arrayBuffer())
  const encoding = bytes[0] === 255 && bytes[1] === 254 ? 'utf-16le' :
    bytes[0] === 254 && bytes[1] === 255 ? 'utf-16be' : 'utf-8'
  let source: string
  try {
    source = new TextDecoder(encoding, { fatal: true }).decode(bytes)
  } catch {
    throw new Error('无法读取文本编码。请使用 UTF-8 或带字节顺序标记的 UTF-16。')
  }
  if (source.includes('\0')) throw new Error('文件包含非文本内容。')
  if (new TextEncoder().encode(source).byteLength > maxProjectBytes) throw new Error('解码后的文本大小上限为 2 MiB。')
  return source
}
