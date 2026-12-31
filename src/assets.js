import * as THREE from 'three';

async function fetchBlob(url, onProgress) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} ${response.status}`);
  const total = Number(response.headers.get('content-length'));
  if (!onProgress || !response.body || !total) {
    const blob = await response.blob();
    onProgress?.(1);
    return blob;
  }
  const reader = response.body.getReader();
  const parts = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    received += value.length;
    onProgress(Math.min(1, received / total));
  }
  return new Blob(parts, { type: response.headers.get('content-type') || '' });
}

/** Averages the progress of several downloads; call the returned function once per file. */
export function createProgress(fileCount, onChange) {
  const shares = [];
  return () => {
    const index = shares.push(0) - 1;
    return (share) => {
      shares[index] = share;
      onChange(shares.reduce((sum, s) => sum + s, 0) / fileCount);
    };
  };
}

export function createTextureLoader(maxAnisotropy) {
  async function load(url, { mipmaps = true, repeat = false, onProgress } = {}) {
    const objectUrl = URL.createObjectURL(await fetchBlob(url, onProgress));
    const image = new Image();
    image.src = objectUrl;
    await image.decode();
    const texture = new THREE.Texture(image);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.generateMipmaps = mipmaps;
    texture.minFilter = mipmaps ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
    texture.anisotropy = mipmaps ? maxAnisotropy : 1;
    if (repeat) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.needsUpdate = true;
    texture.userData.url = objectUrl;
    return texture;
  }
  function release(texture) {
    texture.dispose();
    URL.revokeObjectURL(texture.userData.url);
  }
  return { load, release };
}
