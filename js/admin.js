const adminStatus = document.getElementById('adminStatus');
const adminProductForm = document.getElementById('adminProductForm');

async function initializeAdminPage(){
  try{
    if(window.supabaseConfigReady) await window.supabaseConfigReady;
    if(!await initSupabase()){
      showAdminMessage('Supabase is not configured. Configure the public project settings to use admin tools.');
      return;
    }
    if(!supabaseUser){
      location.replace('admin-login.html');
      return;
    }
    isStoreAdmin = await dbIsStoreAdmin();
    if(!isStoreAdmin){
      await supabaseClient.auth.signOut();
      supabaseUser = null;
      if(adminStatus) showAdminMessage('This account does not have store administrator access.');
      location.replace('admin-login.html?error=unauthorized');
      return;
    }
    if(document.getElementById('adminLoginForm')){
      location.replace('admin.html');
      return;
    }
    document.getElementById('adminEmail').textContent = supabaseUser.email || 'Admin';
    await refreshAdminProducts();
  }catch(error){
    console.error('Could not initialize admin page:', error);
    showAdminMessage('Could not verify admin access: ' + error.message);
    const list = document.getElementById('adminProductList');
    if(list) list.innerHTML = '<p class="muted">Could not load products. Check your admin database setup.</p>';
  }
}

function showAdminMessage(message){
  const element = adminStatus || document.getElementById('adminLoginMessage');
  if(element) element.textContent = message;
}

const adminLoginForm = document.getElementById('adminLoginForm');
if(adminLoginForm){
  const params = new URLSearchParams(location.search);
  if(params.get('error') === 'unauthorized'){
    document.getElementById('adminLoginMessage').textContent = 'This account does not have store administrator access.';
  }
  adminLoginForm.addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector('button[type="submit"]');
    const message = document.getElementById('adminLoginMessage');
    button.disabled = true;
    message.textContent = 'Checking account…';
    try{
      await adminInitPromise;
      if(!useSupabase) throw new Error('Supabase is not configured for this store.');
      if(supabaseUser && isStoreAdmin){
        location.replace('admin.html');
        return;
      }
      const { error } = await supabaseClient.auth.signInWithPassword({
        email:form.elements.email.value.trim(),
        password:form.elements.password.value
      });
      if(error) throw error;
      supabaseUser = (await supabaseClient.auth.getSession()).data.session?.user || null;
      isStoreAdmin = await dbIsStoreAdmin();
      if(!isStoreAdmin){
        await supabaseClient.auth.signOut();
        supabaseUser = null;
        throw new Error('This account does not have store administrator access.');
      }
      location.replace('admin.html');
    }catch(error){
      console.error('Admin sign in failed:', error);
      message.textContent = error.message || 'Could not sign in. Please try again.';
      button.disabled = false;
    }
  });
}

async function refreshAdminProducts(){
  const products = await dbGetAdminProducts();
  document.getElementById('totalProducts').textContent = products.length;
  document.getElementById('activeProducts').textContent = products.filter(product => product.is_active).length;
  const list = document.getElementById('adminProductList');
  list.innerHTML = products.map(product => `
    <article class="admin-product">
      <img src="${escapeAdminHtml(product.image_url || '')}" alt="" loading="lazy">
      <div class="admin-product-info">
        <strong>${escapeAdminHtml(product.name)}</strong>
        <span>${escapeAdminHtml(product.category)} · $${Number(product.price).toFixed(2)} · ${product.is_active ? 'Published' : 'Draft'}</span>
      </div>
    </article>`).join('') || '<p class="muted">No products yet. Add one using the form.</p>';
}

function escapeAdminHtml(value){
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  }[char]));
}

if(adminProductForm){
  adminProductForm.addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector('button[type="submit"]');
    const message = document.getElementById('productFormMessage');
    let saved = false;
    button.disabled = true;
    message.textContent = 'Saving product…';
    try{
      await dbCreateProduct({
        name:form.elements.name.value.trim(),
        category:form.elements.category.value,
        price:Number(form.elements.price.value),
        old_price:form.elements.old_price.value ? Number(form.elements.old_price.value) : null,
        image_url:form.elements.image_url.value.trim(),
        description:form.elements.description.value.trim(),
        stock:Number(form.elements.stock.value),
        is_active:form.elements.is_active.checked
      });
      saved = true;
      form.reset();
      form.elements.stock.value = 100;
      form.elements.is_active.checked = true;
      message.textContent = 'Product saved.';
      await refreshAdminProducts();
    }catch(error){
      console.error('Could not save product:', error);
      message.textContent = saved
        ? 'Product saved, but the list could not be refreshed: ' + error.message
        : 'Could not save product: ' + error.message;
    }finally{
      button.disabled = false;
    }
  });
}

async function adminSignOut(){
  const { error } = await supabaseClient.auth.signOut();
  if(error){
    console.error('Could not sign out:', error);
    showAdminMessage('Could not sign out: ' + error.message);
    return;
  }
  location.replace('admin-login.html');
}

const adminInitPromise = initializeAdminPage();
