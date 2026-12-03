window.supabaseConfigReady = fetch('/api/config', {cache:'no-store'})
  .then(response => {
    if(!response.ok) throw new Error(`Config request failed (${response.status})`);
    return response.json();
  })
  .then(config => {
    if(!config.supabaseUrl || !config.supabaseAnonKey) throw new Error('Public Supabase configuration is incomplete.');
    window.SUPABASE_URL = config.supabaseUrl;
    window.SUPABASE_ANON_KEY = config.supabaseAnonKey;
    return true;
  })
  .catch(error => {
    console.error('Could not load Supabase public config; the local catalogue will be used.', error);
    return false;
  });
