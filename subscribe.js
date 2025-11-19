document.addEventListener('DOMContentLoaded', function () {
  const canonicalModalHTML = `
    <div id="authModal" class="modal" aria-hidden="true">
        <div class="modal-content">
            <button class="modal-close" id="authClose">×</button>
            <h2>Autenticação RMADA</h2>
            <div class="tabs">
                <button class="tab active" data-tab="register">Proprietário</button>
                <button class="tab" data-tab="defense">Defesa Civil</button>
            </div>
            <div class="tab-panels">
                <div class="panel" id="panel-register">
                    <h3>Registrar/Entrar como Proprietário</h3>
                    <p style="font-size: 0.9em; color: #666; margin-bottom: 15px;">Controle total sobre dispositivos e dados</p>
                    
                    <label>Usuário</label>
                    <input id="regUser" type="text" placeholder="seu_usuario">
                    <label>Senha</label>
                    <input id="regPass" type="password" placeholder="sua_senha">
                    <label>Código do Proprietário</label>
                    <input id="regOwnerCode" type="text" placeholder="código_proprietário">
                    <button id="doRegister">Autenticar Proprietário</button>
                    <div id="regMsg" class="small"></div>
                </div>

                <div class="panel" id="panel-defense" style="display:none;">
                    <h3>Acesso Defesa Civil</h3>
                    <p style="font-size: 0.9em; color: #666; margin-bottom: 15px;">Acesso emergencial em tempo real</p>
                    
                    <label>Código de Acesso</label>
                    <input id="defCode" type="text" placeholder="código_defesa_civil">
                    <button id="doDefenseLogin">Entrar Defesa Civil</button>
                    <div id="defMsg" class="small"></div>
                </div>
            </div>
        </div>
    </div>
  `;

  function ensureCanonicalModal() {
    const existing = document.getElementById('authModal');
    if (existing) {
      // replace existing modal with canonical one
      existing.outerHTML = canonicalModalHTML;
    } else {
      document.body.insertAdjacentHTML('beforeend', canonicalModalHTML);
    }
  }

  function setupModalHandlers() {
    const modal = document.getElementById('authModal');
    if (!modal) return;

    const closeBtn = document.getElementById('authClose');
    const tabs = modal.querySelectorAll('.tab');
    const panels = modal.querySelectorAll('.panel');

    function showPanel(name) {
      panels.forEach(p => p.style.display = (p.id === `panel-${name}`) ? '' : 'none');
      tabs.forEach(t => t.classList.toggle('active', t.getAttribute('data-tab') === name));
    }

    tabs.forEach(tab => {
      tab.addEventListener('click', function () {
        const t = this.getAttribute('data-tab');
        showPanel(t);
      });
    });

    function openAuthModal(defaultTab = 'register') {
      modal.style.display = 'block';
      modal.setAttribute('aria-hidden', 'false');
      showPanel(defaultTab);
    }

    function closeAuthModal() {
      modal.style.display = 'none';
      modal.setAttribute('aria-hidden', 'true');
    }

    // close button
    if (closeBtn) closeBtn.addEventListener('click', closeAuthModal);

    // close on outside click
    modal.addEventListener('click', function (e) {
      if (e.target === modal) closeAuthModal();
    });

    // wire up subscribe buttons
    document.querySelectorAll('.subscribe, #subscribeMain').forEach(btn => {
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        // Prefer opening register tab like in Dispositivo.html
        openAuthModal('register');
      });
    });

    // simple handlers for register/defense buttons (placeholder behavior)
    const doRegister = document.getElementById('doRegister');
    if (doRegister) doRegister.addEventListener('click', function () {
      const msg = document.getElementById('regMsg');
      if (msg) msg.textContent = 'Tentando autenticar...';
      // placeholder: real auth handled by app.js / server
      setTimeout(() => { if (msg) msg.textContent = 'Autenticado (simulação).'; }, 800);
    });

    const doDefenseLogin = document.getElementById('doDefenseLogin');
    if (doDefenseLogin) doDefenseLogin.addEventListener('click', function () {
      const msg = document.getElementById('defMsg');
      if (msg) msg.textContent = 'Verificando código...';
      setTimeout(() => { if (msg) msg.textContent = 'Acesso concedido (simulação).'; }, 800);
    });
  }

  // Ensure canonical modal and handlers
  ensureCanonicalModal();
  setupModalHandlers();

});
