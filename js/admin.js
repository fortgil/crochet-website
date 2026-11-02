// ========================================================
//  TWIZIE | ROSETTE CROCHET — ADMIN JAVASCRIPT
// ========================================================

const ADMIN_PASS = 'twizie2026';
let allProducts = [];
let currentFilter = 'all';
let searchQuery = '';

document.addEventListener('DOMContentLoaded', () => {

  // ── 1. AUTHENTICATION CHECK ──────────────────────────────────────
  const btnLogout = document.getElementById('btn-logout');

  function checkAuth() {
    if (sessionStorage.getItem('twizie_admin_auth') !== 'true') {
      window.location.replace('login.html');
      return;
    }
    loadProductsList();
  }

  if (btnLogout) {
    btnLogout.addEventListener('click', () => {
      sessionStorage.removeItem('twizie_admin_auth');
      window.location.replace('login.html');
    });
  }

  // ── 2. DATA LOADING FROM SUPABASE (WITH FALLBACK) ──────────────────
  function updateCloudBadge(status, text) {
    const badge = document.getElementById('cloud-status');
    if (!badge) return;
    if (status === 'connected') {
      badge.textContent = `🟢 ${text || 'Cloud Synced'}`;
      badge.style.background = 'rgba(34, 197, 94, 0.2)';
      badge.style.color = '#22c55e';
      badge.style.borderColor = 'rgba(34, 197, 94, 0.4)';
    } else if (status === 'saving') {
      badge.textContent = `⏳ ${text || 'Syncing...'}`;
      badge.style.background = 'rgba(59, 130, 246, 0.2)';
      badge.style.color = '#60a5fa';
      badge.style.borderColor = 'rgba(59, 130, 246, 0.4)';
    } else {
      badge.textContent = `🔴 ${text || 'Offline / Local'}`;
      badge.style.background = 'rgba(239, 68, 68, 0.2)';
      badge.style.color = '#ef4444';
      badge.style.borderColor = 'rgba(239, 68, 68, 0.4)';
    }
  }

  async function loadProductsList() {
    showToast('Connecting to cloud database...');
    let products = [];
    
    let client = typeof getSupabaseClient === 'function' ? getSupabaseClient() : (window.supabaseClient || null);
    if (!client) {
      for (let i = 0; i < 5; i++) {
        await new Promise(r => setTimeout(r, 400));
        client = typeof getSupabaseClient === 'function' ? getSupabaseClient() : (window.supabaseClient || null);
        if (client) break;
      }
    }

    if (client) {
      try {
        const { data, error } = await client
          .from('products')
          .select('*')
          .order('created_at', { ascending: false });

        if (error) {
          console.warn('[Supabase] Error fetching products:', error);
          updateCloudBadge('error', 'Cloud Error');
          showToast('⚠️ Cloud load failed: ' + error.message);
        } else if (data && data.length > 0) {
          products = data;
          updateCloudBadge('connected', 'Cloud Synced');
          localStorage.setItem('twizie_products', JSON.stringify(data));
          showToast(`✓ Loaded ${data.length} products from cloud!`);
        }
      } catch (err) {
        console.warn('[Supabase] Fetch error:', err);
        updateCloudBadge('error', 'Connection Failed');
      }
    } else {
      updateCloudBadge('error', 'No Cloud SDK');
      console.warn('[Supabase] Client not initialized.');
    }

    // Fallback to localStorage if Supabase has 0 rows or is offline
    if (!products || products.length === 0) {
      const local = localStorage.getItem('twizie_products');
      if (local) {
        try { products = JSON.parse(local); } catch(e){}
      }
    }

    allProducts = products;
    updateStats();
    renderProducts();
  }

  // ── 3. UPDATE STATS COUNTERS ──────────────────────────────────────
  function updateStats() {
    const statTotal = document.getElementById('stat-total');
    const statBags = document.getElementById('stat-bags');
    const statHats = document.getElementById('stat-hats');
    const statAcc = document.getElementById('stat-accessories');

    if (statTotal) statTotal.textContent = allProducts.length;
    if (statBags) statBags.textContent = allProducts.filter(p => p.category === 'bags').length;
    if (statHats) statHats.textContent = allProducts.filter(p => p.category === 'hats').length;
    if (statAcc) statAcc.textContent = allProducts.filter(p => p.category === 'accessories').length;
  }

  // ── 4. RENDER PRODUCT CARDS ────────────────────────────────────────
  const grid = document.getElementById('product-admin-grid');

  function renderProducts() {
    if (!grid) return;

    let filtered = allProducts.filter(p => {
      const matchesCat = currentFilter === 'all' || p.category === currentFilter;
      const matchesSearch = !searchQuery || 
        p.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
        (p.description && p.description.toLowerCase().includes(searchQuery.toLowerCase())) ||
        p.id.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCat && matchesSearch;
    });

    if (filtered.length === 0) {
      grid.innerHTML = `
        <div style="grid-column: 1/-1; text-align: center; padding: 40px; color: #888;">
          <div style="font-size: 2.5rem; margin-bottom: 10px;">📦</div>
          <h3>No products found</h3>
          <p>Try clearing your search or add a new product.</p>
        </div>
      `;
      return;
    }

    grid.innerHTML = filtered.map(p => {
      const isCustom = p.type === 'reference';
      const statusClass = p.status || 'available';
      const statusLabel = statusClass === 'sold-out' ? 'Sold Out' : (statusClass === 'custom' ? 'Custom Order' : 'Available');

      return `
        <div class="admin-prod-card" data-id="${p.id}">
          <div class="card-img-wrap" onclick="openAdminLightbox('${p.id}')" title="Click to view full photo">
            <img src="${p.image || 'images/BAG 2.jpg'}" alt="${p.name}" onerror="this.src='images/BAG 2.jpg';" />
            <span class="card-type-badge">${isCustom ? 'Custom Reference' : 'Ready-Made'}</span>
            <span class="card-status-badge ${statusClass}">${statusLabel}</span>
            <span class="admin-zoom-badge">🔍 View Full</span>
          </div>
          <div class="card-body">
            <h4 class="card-title">${p.name}</h4>
            <p class="card-desc">${p.description || 'Handmade crochet piece'}</p>

            <div class="card-edit-row">
              <div class="quick-price-box">
                <label>KSh</label>
                <input type="number" class="quick-price-input" id="price-${p.id}" value="${p.price}" min="0" step="50" />
              </div>
              <div class="quick-stock-box">
                <label>Stock</label>
                <input type="number" class="quick-stock-input" id="stock-${p.id}" value="${p.stock || 1}" min="0" />
              </div>
            </div>

            <div class="card-actions">
              <button class="btn-save-row" onclick="quickSaveProduct('${p.id}')">💾 Save</button>
              <button class="btn-outline btn-sm" onclick="editProductModal('${p.id}')">✏️ Edit</button>
              <button class="btn-del-row" onclick="deleteProduct('${p.id}')" title="Delete">🗑️</button>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  // ── 5. QUICK SAVE PRICE & STOCK INLINE ─────────────────────────────
  window.quickSaveProduct = async (id) => {
    const priceInput = document.getElementById(`price-${id}`);
    const stockInput = document.getElementById(`stock-${id}`);
    if (!priceInput) return;

    const newPrice = Number(priceInput.value);
    const newStock = stockInput ? Number(stockInput.value) : 1;
    const newStatus = newStock <= 0 ? 'sold-out' : 'available';

    // Update local state
    const p = allProducts.find(item => item.id === id);
    if (p) {
      p.price = newPrice;
      p.stock = newStock;
      if (p.type !== 'reference') p.status = newStatus;
    }

    // Save to Supabase Cloud
    const client = typeof getSupabaseClient === 'function' ? getSupabaseClient() : (window.supabaseClient || null);
    if (client) {
      updateCloudBadge('saving', 'Saving...');
      try {
        const { error } = await client
          .from('products')
          .update({ price: newPrice, stock: newStock, status: p ? p.status : newStatus })
          .eq('id', id);

        if (error) {
          console.error('[Supabase] Error saving:', error);
          updateCloudBadge('error', 'Save Failed');
          showToast('⚠️ Cloud save failed: ' + error.message);
        } else {
          updateCloudBadge('connected', 'Cloud Synced');
          showToast(`✓ Updated ${p ? p.name : 'item'} to KSh ${newPrice.toLocaleString()} on live site!`);
        }
      } catch (err) {
        console.error(err);
        updateCloudBadge('error', 'Save Error');
      }
    } else {
      updateCloudBadge('error', 'Not Connected');
      showToast('⚠️ Not connected to cloud database! Changes saved locally only.');
    }

    // Also sync localStorage cache
    localStorage.setItem('twizie_products', JSON.stringify(allProducts));
    updateStats();
    renderProducts();
  };

  // ── 6. DELETE PRODUCT ─────────────────────────────────────────────
  window.deleteProduct = async (id) => {
    const p = allProducts.find(item => item.id === id);
    const name = p ? p.name : 'this product';
    if (!confirm(`Are you sure you want to delete "${name}" from the live store?`)) return;

    allProducts = allProducts.filter(item => item.id !== id);

    const client = typeof getSupabaseClient === 'function' ? getSupabaseClient() : (window.supabaseClient || null);
    if (client) {
      updateCloudBadge('saving', 'Deleting...');
      try {
        const { error } = await client.from('products').delete().eq('id', id);
        if (error) {
          console.error('[Supabase Delete Error]:', error);
          updateCloudBadge('error', 'Delete Failed');
          showToast('⚠️ Could not delete from cloud: ' + error.message);
        } else {
          updateCloudBadge('connected', 'Cloud Synced');
          showToast(`🗑️ Deleted "${name}" from live site!`);
        }
      } catch (err) {
        console.error(err);
      }
    } else {
      showToast(`🗑️ Deleted ${name} locally (offline)`);
    }

    localStorage.setItem('twizie_products', JSON.stringify(allProducts));
    updateStats();
    renderProducts();
  };

  // ── 7. ADD / EDIT PRODUCT MODAL ───────────────────────────────────
  const modal = document.getElementById('product-modal');
  const modalTitle = document.getElementById('modal-title');
  const modalClose = document.getElementById('modal-close');
  const btnOpenAdd = document.getElementById('btn-open-add-modal');
  const form = document.getElementById('product-form');

  const prodIdInput = document.getElementById('prod-id');
  const prodNameInput = document.getElementById('prod-name');
  const prodCatInput = document.getElementById('prod-category');
  const prodTypeInput = document.getElementById('prod-type');
  const prodPriceInput = document.getElementById('prod-price');
  const prodStockInput = document.getElementById('prod-stock');
  const prodStatusInput = document.getElementById('prod-status');
  const prodImgUrlInput = document.getElementById('prod-image-url');
  const prodDescInput = document.getElementById('prod-desc');
  const imgPreview = document.getElementById('image-preview');

  const fileDropArea = document.getElementById('file-drop-area');
  const fileInput = document.getElementById('prod-file-input');

  function openModal(title = 'Add New Product') {
    if (modalTitle) modalTitle.textContent = title;
    if (modal) modal.style.display = 'flex';
  }

  function closeModal() {
    if (modal) modal.style.display = 'none';
    if (form) form.reset();
    if (imgPreview) {
      imgPreview.src = '';
      imgPreview.style.display = 'none';
    }
  }

  if (btnOpenAdd) {
    btnOpenAdd.addEventListener('click', () => {
      if (form) form.reset();
      if (prodIdInput) prodIdInput.value = '';
      if (imgPreview) imgPreview.style.display = 'none';
      openModal('Add New Product');
    });
  }

  if (modalClose) modalClose.addEventListener('click', closeModal);

  window.editProductModal = (id) => {
    const p = allProducts.find(item => item.id === id);
    if (!p) return;

    if (prodIdInput) prodIdInput.value = p.id;
    if (prodNameInput) prodNameInput.value = p.name;
    if (prodCatInput) prodCatInput.value = p.category;
    if (prodTypeInput) prodTypeInput.value = p.type;
    if (prodPriceInput) prodPriceInput.value = p.price;
    if (prodStockInput) prodStockInput.value = p.stock || 1;
    if (prodStatusInput) prodStatusInput.value = p.status || 'available';
    if (prodImgUrlInput) prodImgUrlInput.value = p.image || '';
    if (prodDescInput) prodDescInput.value = p.description || '';

    if (p.image && imgPreview) {
      imgPreview.src = p.image;
      imgPreview.style.display = 'block';
    }

    openModal(`Edit: ${p.name}`);
  };

  // Image Upload handler (Uploads to Supabase Storage)
  if (fileDropArea && fileInput) {
    fileDropArea.addEventListener('click', () => fileInput.click());

    fileInput.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;

      // Local preview immediately
      const reader = new FileReader();
      reader.onload = (ev) => {
        if (imgPreview) {
          imgPreview.src = ev.target.result;
          imgPreview.style.display = 'block';
        }
      };
      reader.readAsDataURL(file);

      // Upload to Supabase Storage
      const client = typeof getSupabaseClient === 'function' ? getSupabaseClient() : (window.supabaseClient || null);
      if (client) {
        showToast('Uploading photo to cloud storage...');
        try {
          const fileExt = file.name.split('.').pop();
          const fileName = `product_${Date.now()}.${fileExt}`;
          const { data, error } = await client.storage
            .from('product-images')
            .upload(fileName, file, { cacheControl: '3600', upsert: true });

          if (error) {
            console.error('[Supabase Storage Error]:', error);
            showToast('⚠️ Image upload error. You can still use local path.');
          } else {
            const { data: publicUrlData } = client.storage
              .from('product-images')
              .getPublicUrl(fileName);

            if (publicUrlData && publicUrlData.publicUrl) {
              if (prodImgUrlInput) prodImgUrlInput.value = publicUrlData.publicUrl;
              showToast('✓ Photo uploaded to cloud!');
            }
          }
        } catch (err) {
          console.error(err);
        }
      }
    });
  }

  // Handle Form Submission (Save to Supabase)
  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      const btnSave = document.getElementById('btn-save-product');
      if (btnSave) {
        btnSave.disabled = true;
        btnSave.textContent = 'Saving to Live Site...';
      }

      const id = prodIdInput.value.trim() || `prod_${Date.now()}`;
      const productData = {
        id: id,
        name: prodNameInput.value.trim(),
        category: prodCatInput.value,
        type: prodTypeInput.value,
        price: Number(prodPriceInput.value),
        stock: Number(prodStockInput.value) || 1,
        status: prodStatusInput.value,
        image: prodImgUrlInput.value.trim() || 'images/BAG 2.jpg',
        description: prodDescInput.value.trim()
      };

      // Save to Supabase Cloud
      const client = typeof getSupabaseClient === 'function' ? getSupabaseClient() : (window.supabaseClient || null);
      if (client) {
        updateCloudBadge('saving', 'Saving...');
        showToast('Syncing with live site...');
        try {
          const { error } = await client
            .from('products')
            .upsert([productData]);

          if (error) {
            console.error('[Supabase Error]:', error);
            updateCloudBadge('error', 'Save Failed');
            showToast('⚠️ Cloud save failed: ' + error.message);
          } else {
            updateCloudBadge('connected', 'Cloud Synced');
            showToast(`✓ "${productData.name}" is now live on the website!`);
          }
        } catch (err) {
          console.error(err);
          updateCloudBadge('error', 'Network Error');
          showToast('⚠️ Network error saving to cloud.');
        }
      } else {
        updateCloudBadge('error', 'Offline');
        showToast('⚠️ Saved locally only — cloud database not reachable.');
      }

      // Update local state
      const existingIdx = allProducts.findIndex(p => p.id === id);
      if (existingIdx >= 0) {
        allProducts[existingIdx] = productData;
      } else {
        allProducts.unshift(productData);
      }

      localStorage.setItem('twizie_products', JSON.stringify(allProducts));
      
      if (btnSave) {
        btnSave.disabled = false;
        btnSave.textContent = 'Save Product ✿';
      }

      closeModal();
      updateStats();
      renderProducts();
    });
  }

  // ── 8. SEARCH & FILTERS ───────────────────────────────────────────
  const searchInput = document.getElementById('search-input');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      searchQuery = e.target.value.trim();
      renderProducts();
    });
  }

  const filterChips = document.querySelectorAll('.filter-chip');
  filterChips.forEach(chip => {
    chip.addEventListener('click', () => {
      filterChips.forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      currentFilter = chip.getAttribute('data-cat') || 'all';
      renderProducts();
    });
  });

  // ── 9. TOAST NOTIFICATIONS ────────────────────────────────────────
  function showToast(msg) {
    const toast = document.getElementById('admin-toast');
    if (!toast) return;
    toast.textContent = msg;
    toast.style.display = 'block';
    setTimeout(() => {
      toast.style.display = 'none';
    }, 3000);
  }

  // ── 10. ADMIN LIGHTBOX IMAGE VIEWER ──────────────────────────────
  const adminLightbox = document.getElementById('admin-lightbox-modal');
  const adminLightboxImg = document.getElementById('admin-lightbox-image');
  const adminLightboxTitle = document.getElementById('admin-lightbox-title');
  const adminLightboxPrice = document.getElementById('admin-lightbox-price');
  const adminLightboxDesc = document.getElementById('admin-lightbox-desc');
  const adminLightboxClose = document.getElementById('admin-lightbox-close');
  const adminLightboxOverlay = document.getElementById('admin-lightbox-overlay');
  const adminImgContainer = document.getElementById('admin-lightbox-img-container');

  window.openAdminLightbox = (productId) => {
    const p = allProducts.find(item => item.id === productId);
    if (!p || !p.image) return;

    if (adminLightboxImg) {
      adminLightboxImg.src = p.image;
      adminLightboxImg.alt = p.name;
    }
    if (adminLightboxTitle) adminLightboxTitle.textContent = p.name;
    if (adminLightboxPrice) adminLightboxPrice.textContent = `KSh ${Number(p.price).toLocaleString('en-KE')}`;
    if (adminLightboxDesc) adminLightboxDesc.textContent = p.description || '';

    if (adminImgContainer) {
      adminImgContainer.classList.remove('zoomed');
      adminImgContainer.onclick = () => adminImgContainer.classList.toggle('zoomed');
    }

    if (adminLightbox) {
      adminLightbox.style.display = 'flex';
      document.body.style.overflow = 'hidden';
    }
  };

  function closeAdminLightbox() {
    if (adminLightbox) {
      adminLightbox.style.display = 'none';
      document.body.style.overflow = '';
      if (adminImgContainer) adminImgContainer.classList.remove('zoomed');
    }
  }

  if (adminLightboxClose) adminLightboxClose.addEventListener('click', closeAdminLightbox);
  if (adminLightboxOverlay) adminLightboxOverlay.addEventListener('click', closeAdminLightbox);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeAdminLightbox();
  });

  // Check auth on startup
  checkAuth();

});
