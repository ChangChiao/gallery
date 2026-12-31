// Picture textures: every work keeps a 1024 px version, the last few visited also get 2560 px.
const MAX_LARGE = 3;

/**
 * @param materials one material per work, with a uT texture uniform
 * @param textures  loader from assets.js
 */
export function createPictures({ works, materials, placeholder, textures, onChange }) {
  const small = [];
  const large = new Map(); // index -> texture, or null while loading; oldest visit first
  const show = (i, texture) => {
    materials[i].uniforms.uT.value = texture;
  };

  async function loadSmall(i, onProgress) {
    const texture = await textures.load(`art/${works[i].id}-1024.jpg`, { onProgress });
    small[i] = texture;
    if (!large.get(i)) show(i, texture);
    onChange();
    return texture.userData.url;
  }

  async function loadLarge(i) {
    if (large.has(i)) {
      const texture = large.get(i);
      large.delete(i);
      large.set(i, texture);
      return;
    }
    large.set(i, null);
    try {
      const texture = await textures.load(`art/${works[i].id}-2560.jpg`);
      if (!large.has(i)) {
        textures.release(texture);
        return;
      }
      large.set(i, texture);
      show(i, texture);
      onChange();
      for (const [k, old] of large) {
        if (large.size > MAX_LARGE && k !== i && old) {
          large.delete(k);
          show(k, small[k] || placeholder);
          textures.release(old);
        }
      }
    } catch (error) {
      // the small version stays up; the next visit tries again
      console.warn(error);
      large.delete(i);
    }
  }

  return { loadSmall, loadLarge };
}
