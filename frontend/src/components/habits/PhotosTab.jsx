import { useCallback, useContext, useEffect, useRef, useState } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import { Context } from "../../context/context";
import { Btn } from "../ui";

const fmt = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

/* Shrinks a phone photo to about 900px wide JPEG so it uploads fast and stays small. */
const shrink = (file) =>
  new Promise((resolve, reject) => {
    const img = new Image();
    const src = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, 900 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(src);
      resolve(c.toDataURL("image/jpeg", 0.78));
    };
    img.onerror = () => {
      URL.revokeObjectURL(src);
      reject(new Error("That file is not an image"));
    };
    img.src = src;
  });

const TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

const PhotosTab = () => {
  const { id, token, url, refreshStreak } = useContext(Context);
  const headers = { Authorization: `Bearer ${token}` };
  const [photos, setPhotos] = useState(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const fileRef = useRef(null);

  const load = useCallback(async () => {
    try {
      const r = await axios.get(`${url}/photos/${id}`, { headers: { Authorization: `Bearer ${token}` } });
      setPhotos(r.data);
    } catch {
      setPhotos([]);
    }
  }, [id, token, url]);

  useEffect(() => {
    if (id) load();
  }, [id, load]);

  const upload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!TYPES.includes(file.type)) return setError("That file is not a supported image. Choose a JPG, PNG or WebP photo.");
    if (file.size > MAX_BYTES) return setError("That photo is over 5 MB. Choose a smaller one.");
    setError("");
    setBusy(true);
    try {
      const image = await shrink(file);
      await axios.post(`${url}/photos/${id}`, { image, note }, { headers });
      setNote("");
      toast.success("Photo added");
      await load();
      refreshStreak();
    } catch (err) {
      setError(err.response?.data?.message || err.message || "Could not upload that photo.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (photoId) => {
    if (!window.confirm("Delete this photo?")) return;
    try {
      await axios.delete(`${url}/photos/${id}/${photoId}`, { headers });
      load();
    } catch {
      toast.error("Could not delete");
    }
  };

  const newest = photos?.[0];
  const oldest = photos?.[photos.length - 1];

  return (
    <div>
      <div className="on-dark rounded-2xl border border-white/10 bg-navy p-6">
        <h2 className="font-display text-4xl font-black uppercase leading-none">Add a photo</h2>
        <p className="mt-2 text-sm text-white/65">
          Same spot, same light, once every two weeks. Photos are private to your account.
        </p>
        <label className="mt-5 block max-w-sm text-xs font-bold uppercase tracking-wider text-white/60">
          Note (optional)
          <input className="fn-field mt-1" maxLength={140} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Week 4, front" />
        </label>
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={upload} className="sr-only" id="photo-input" />
        <Btn type="button" disabled={busy} onClick={() => fileRef.current?.click()} className="mt-6">
          {busy ? "Uploading" : "Choose photo"}
        </Btn>
        {error && (
          <p role="alert" className="mt-3 text-sm font-semibold text-orange-400">
            {error}
          </p>
        )}
      </div>

      {photos && photos.length === 0 && (
        <p className="mt-8 text-white/70">No photos yet. Add your first to start the timeline.</p>
      )}

      {photos && photos.length >= 2 && (
        <section className="mt-10" aria-labelledby="ba-h">
          <h3 id="ba-h" className="font-display text-3xl font-black uppercase">First vs latest</h3>
          <div className="mt-4 grid grid-cols-2 gap-4">
            {[oldest, newest].map((p, i) => (
              <figure key={p.id} className="on-dark overflow-hidden rounded-2xl border border-white/10 bg-navy">
                <img src={p.image} alt={`${i ? "Latest" : "First"} progress photo, ${fmt(p.taken_on)}`} width={600} height={800} className="aspect-[3/4] w-full object-cover" />
                <figcaption className="px-4 py-3 text-sm font-semibold">
                  {i ? "Latest" : "First"} · {fmt(p.taken_on)}
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      {photos && photos.length > 0 && (
        <section className="mt-10" aria-labelledby="all-h">
          <h3 id="all-h" className="font-display text-3xl font-black uppercase">All photos</h3>
          <ul className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {photos.map((p) => (
              <li key={p.id} className="on-dark overflow-hidden rounded-2xl border border-white/10 bg-navy">
                <img src={p.image} alt={`Progress photo, ${fmt(p.taken_on)}`} width={600} height={800} loading="lazy" className="aspect-[3/4] w-full object-cover" />
                <div className="flex items-start justify-between gap-2 px-3 py-2.5">
                  <p className="text-sm">
                    <span className="block font-semibold">{fmt(p.taken_on)}</span>
                    {p.note && <span className="block text-white/60">{p.note}</span>}
                  </p>
                  <button onClick={() => remove(p.id)} className="inline-flex min-h-11 min-w-11 items-center justify-center text-xs font-bold uppercase tracking-wider text-white/55 hover:text-gold" aria-label={`Delete photo from ${fmt(p.taken_on)}`}>
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};

export default PhotosTab;
