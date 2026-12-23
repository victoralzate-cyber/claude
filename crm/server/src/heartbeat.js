// In-memory heartbeats of the background jobs, for Ajustes → Estado del sistema.
const beats = {};
export const startedAt = new Date().toISOString();
export const beat = (name) => { (beats[name] ??= {}).at = new Date().toISOString(); };
export const beatError = (name, e) => { (beats[name] ??= {}).error = { at: new Date().toISOString(), message: String(e?.message || e).slice(0, 200) }; };
export const heartbeats = () => beats;
