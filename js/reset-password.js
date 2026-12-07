let resetClient = null;
const resetForm = document.getElementById('resetForm');
const resetStatus = document.getElementById('resetStatus');
const expiredActions = document.getElementById('expiredActions');

function showExpiredLink(){
  resetForm.hidden = true;
  expiredActions.hidden = false;
  resetStatus.className = 'reset-status error';
  resetStatus.textContent = 'Link expired. Request a new reset link.';
}

function showResetSetupError(message){
  resetForm.hidden = true;
  expiredActions.hidden = false;
  resetStatus.className = 'reset-status error';
  resetStatus.textContent = message;
}

async function initializePasswordReset(){
  const params = new URLSearchParams(window.location.search);
  const tokenHash = params.get('token_hash');
  const type = params.get('type');
  if(!tokenHash || type !== 'recovery'){
    showExpiredLink();
    return;
  }
  let config;
  try{
    if(!window.supabase?.createClient) throw new Error('Supabase client did not load.');
    const configResponse = await fetch('/api/config', {cache:'no-store'});
    if(!configResponse.ok) throw new Error('Supabase configuration is unavailable. Open this page through the SwiftBuy web server.');
    config = await configResponse.json();
    if(!config.supabaseUrl || !config.supabaseAnonKey) throw new Error('Supabase configuration is incomplete.');
    resetClient = window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey);
  }catch(error){
    console.error('Could not initialize password reset:', error);
    showResetSetupError(error.message || 'Could not connect to SwiftBuy. Try again later.');
    return;
  }
  try{
    const {data, error} = await resetClient.auth.verifyOtp({token_hash:tokenHash,type:'recovery'});
    if(error) throw error;
    if(!data.session){
      showExpiredLink();
      return;
    }
    window.history.replaceState(null, '', window.location.pathname);
    resetForm.hidden = false;
    resetStatus.className = 'reset-status';
    resetStatus.textContent = 'Enter and confirm your new password.';
  }catch(error){
    console.error('Could not verify password reset link:', error);
    if(error.status === 400 || error.status === 401 || error.status === 422 || /expired|invalid|already used/i.test(error.message || '')){
      showExpiredLink();
    }else{
      showResetSetupError('Could not verify the reset link. Check your connection and try again.');
    }
  }
}

resetForm.addEventListener('submit', async event => {
  event.preventDefault();
  const password = resetForm.elements.password.value;
  const confirmation = resetForm.elements.confirm_password.value;
  const button = resetForm.querySelector('button[type="submit"]');
  if(password.length < 6){
    resetStatus.className = 'reset-status error';
    resetStatus.textContent = 'Password must be at least 6 characters.';
    return;
  }
  if(password !== confirmation){
    resetStatus.className = 'reset-status error';
    resetStatus.textContent = 'Passwords do not match.';
    return;
  }
  button.disabled = true;
  resetStatus.className = 'reset-status';
  resetStatus.textContent = 'Updating your password…';
  try{
    const {error} = await resetClient.auth.updateUser({password});
    if(error) throw error;
    const {error:signOutError} = await resetClient.auth.signOut({scope:'local'});
    if(signOutError) console.error('Password changed, but could not end the recovery session:', signOutError);
    resetForm.hidden = true;
    resetStatus.className = 'reset-status success';
    resetStatus.textContent = 'Password changed! Redirecting to login...';
    window.setTimeout(() => window.location.assign('login.html'), 2000);
  }catch(error){
    console.error('Could not update password:', error);
    resetStatus.className = 'reset-status error';
    resetStatus.textContent = 'Could not update password: ' + error.message;
    button.disabled = false;
  }
});

initializePasswordReset();
