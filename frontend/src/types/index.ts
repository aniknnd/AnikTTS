export type ModelMeta = { description?: string; supported_languages?: string[]; supports_bengali?: boolean;
  voice_cloning?: boolean; persistent_profile?: boolean; size_mb?: number; download_size_mb?: number;
  hardware?: string; gpu?: string[]; docs_url?: string; hf_repo?: string; ref_audio_seconds?: string | null }
export type ModelJob = { status?: string; current_file?: string; downloaded_mb?: number; total_mb?: number; error?: string | null }
export type ModelInfo = { id: string; name: string; model_type: string; repository?: string; version?: string;
  license?: string; installation_status: string; installation_path?: string; metadata: ModelMeta;
  job?: ModelJob; engine?: { loaded: boolean; device?: string }; disk_mb?: number }
export type Hardware = { cpu: { physical_cores: number; logical_cores: number; arch: string };
  ram_total_mb: number; ram_available_mb: number; ram_percent: number;
  disk: { free_gb: number; total_gb: number; used_percent: number };
  gpus: { vendor: string; name: string; vram_total_mb?: number | null; vram_used_mb?: number | null; backend: string }[];
  torch: { installed: boolean; version?: string; hip?: string | null; cuda_available?: boolean; error?: string };
  ffmpeg: boolean; python: string; os: string }
export type Dashboard = { installed_tts: number; installed_stt: number; catalog_tts: number; catalog_stt: number;
  voice_profiles: number; generations: number; models_disk_mb: number; hardware: Hardware;
  recent_generations: { id: number; text: string; file?: string | null; model_id?: string; created_at: string }[] }
export type Voice = { id: number; name: string; model_id: string; language: string; transcript?: string; reference_audio_path?: string; created_at: string }
export type Recording = { id: number; filename: string; path?: string; duration: number; sample_rate?: number; channels?: number; size_mb?: number; rms_dbfs?: number | null; warnings?: string[] }
export type Generation = { id: number; model_id: string; voice_profile_id?: number | null; input_text: string; file?: string | null; duration?: number | null; generation_time?: number | null; created_at: string }
export type Settings = { device: string; max_upload_mb: number; max_recording_seconds: number; noise_reduction: boolean }
