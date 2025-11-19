/**
 * CONTROLE DE VISIBILIDADE POR ROLE
 * Gerencia quais painéis e botões aparecem baseado no papel do usuário
 * 
 * Roles:
 * - "public" / null: Apenas visualização de dados
 * - "defense": Monitor VPN + conexões
 * - "owner": Controle total
 */

class RoleControls {
    constructor() {
        this.currentRole = this.getStoredRole();
        this.init();
    }

    getStoredRole() {
        const token = localStorage.getItem('rmada_token');
        const role = localStorage.getItem('rmada_role');
        
        if (!token || !role) {
            return 'public';
        }
        return role;
    }

    init() {
        console.log(`[RoleControls] Inicializando com role: ${this.currentRole}`);
        
        // Aplicar visibilidade baseada em role
        this.updateUIVisibility();
        
        // Escutar mudanças no localStorage (login/logout em outra aba)
        window.addEventListener('storage', (e) => {
            if (e.key === 'rmada_role' || e.key === 'rmada_token') {
                this.currentRole = this.getStoredRole();
                this.updateUIVisibility();
            }
        });

        // Registrar event listeners para botões
        this.setupEventListeners();
        
        // Atualizar indicador de perfil
        this.updateProfileBar();
    }

    updateUIVisibility() {
        const role = this.currentRole;

        // Ocultar todos os painéis por padrão
        const panels = document.querySelectorAll('.control-section');
        panels.forEach(p => p.style.display = 'none');

        // Mostrar/ocultar baseado no role
        console.log(`[RoleControls] Atualizando visibilidade para role: ${role}`);

        if (role === 'owner') {
            // PROPRIETÁRIO: Acesso total
            document.getElementById('vpnPanel').style.display = 'block';
            document.getElementById('vpnControls').style.display = 'block';
            document.getElementById('deviceControlPanel').style.display = 'block';
            document.getElementById('adminPanel').style.display = 'block';
            document.getElementById('userProfileBar').style.display = 'block';
            
            console.log('[RoleControls] Proprietário: Todos os painéis visíveis');

        } else if (role === 'defense') {
            // DEFESA CIVIL: Monitoramento apenas
            document.getElementById('vpnPanel').style.display = 'block';
            // NÃO mostrar controles VPN
            document.getElementById('vpnControls').style.display = 'none';
            // NÃO mostrar controles de dispositivos
            document.getElementById('deviceControlPanel').style.display = 'none';
            document.getElementById('adminPanel').style.display = 'none';
            document.getElementById('userProfileBar').style.display = 'block';
            
            console.log('[RoleControls] Defesa Civil: Apenas monitoramento VPN');

        } else if (role === 'public') {
            // PÚBLICO: Apenas visualização (nenhum painel de controle)
            // Todos os painéis ficam ocultos
            document.getElementById('userProfileBar').style.display = 'none';
            
            console.log('[RoleControls] Público: Sem painéis de controle');
        }
    }

    setupEventListeners() {
        const role = this.currentRole;

        if (role !== 'owner') {
            console.log('[RoleControls] Role não é owner, botões desativados');
            return; // Botões desativados para non-owners
        }

        // VPN Controls (Owner only)
        const vpnRestartBtn = document.getElementById('vpnRestartBtn');
        if (vpnRestartBtn) {
            vpnRestartBtn.addEventListener('click', () => this.handleVPNRestart());
        }

        const vpnResetBtn = document.getElementById('vpnResetBtn');
        if (vpnResetBtn) {
            vpnResetBtn.addEventListener('click', () => this.handleVPNReset());
        }

        const vpnStatsBtn = document.getElementById('vpnStatsBtn');
        if (vpnStatsBtn) {
            vpnStatsBtn.addEventListener('click', () => this.handleVPNStats());
        }

        // Device Controls (Owner only)
        const addDeviceBtn = document.getElementById('addDeviceBtn');
        if (addDeviceBtn) {
            addDeviceBtn.addEventListener('click', () => this.handleAddDevice());
        }

        const configThresholdBtn = document.getElementById('configThresholdBtn');
        if (configThresholdBtn) {
            configThresholdBtn.addEventListener('click', () => this.handleConfigThresholds());
        }

        const backupDataBtn = document.getElementById('backupDataBtn');
        if (backupDataBtn) {
            backupDataBtn.addEventListener('click', () => this.handleBackupData());
        }

        const resetDataBtn = document.getElementById('resetDataBtn');
        if (resetDataBtn) {
            resetDataBtn.addEventListener('click', () => this.handleResetData());
        }

        // Admin Controls (Owner only)
        const logsBtn = document.getElementById('logsBtn');
        if (logsBtn) {
            logsBtn.addEventListener('click', () => this.handleViewLogs());
        }

        const settingsBtn = document.getElementById('settingsBtn');
        if (settingsBtn) {
            settingsBtn.addEventListener('click', () => this.handleSettings());
        }

        const usersBtn = document.getElementById('usersBtn');
        if (usersBtn) {
            usersBtn.addEventListener('click', () => this.handleManageUsers());
        }

        const logoutBtn = document.getElementById('logoutBtn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', () => this.handleLogout());
        }

        console.log('[RoleControls] Event listeners registrados para proprietário');
    }

    updateProfileBar() {
        const roleElement = document.getElementById('profileRole');
        const statusElement = document.getElementById('profileStatus');
        const tokenElement = document.getElementById('profileTokenStatus');
        const connectedElement = document.getElementById('profileConnected');

        if (!roleElement) return;

        const roleMap = {
            'owner': '👑 Proprietário',
            'defense': '🛡️ Defesa Civil',
            'public': '👤 Público'
        };

        roleElement.textContent = roleMap[this.currentRole] || 'Desconhecido';
        statusElement.textContent = this.currentRole === 'public' ? '❌ Não autenticado' : '✅ Autenticado';
        
        const token = localStorage.getItem('rmada_token');
        if (token) {
            const shortToken = token.substring(0, 20) + '...';
            tokenElement.textContent = shortToken;
        } else {
            tokenElement.textContent = 'Nenhum';
        }

        const isConnected = window.ws && window.ws.readyState === WebSocket.OPEN ? '✅ Online' : '❌ Offline';
        connectedElement.textContent = isConnected;
    }

    // ==================== VPN HANDLERS ====================

    async handleVPNRestart() {
        if (!confirm('Tem certeza que deseja reiniciar a VPN?')) return;

        try {
            const token = localStorage.getItem('rmada_token');
            const response = await fetch('/api/vpn/restart', {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (response.ok) {
                alert('VPN reiniciada com sucesso!');
            } else {
                alert('Erro ao reiniciar VPN: ' + response.statusText);
            }
        } catch (err) {
            console.error('[RoleControls] Erro ao reiniciar VPN:', err);
            alert('Erro ao reiniciar VPN');
        }
    }

    async handleVPNReset() {
        if (!confirm('Tem certeza? Isso resetará todas as configurações VPN!')) return;

        try {
            const token = localStorage.getItem('rmada_token');
            const response = await fetch('/api/vpn/reset', {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (response.ok) {
                alert('VPN resetada!');
                setTimeout(() => location.reload(), 2000);
            } else {
                alert('Erro ao resetar VPN');
            }
        } catch (err) {
            console.error('[RoleControls] Erro ao resetar VPN:', err);
            alert('Erro ao resetar VPN');
        }
    }

    async handleVPNStats() {
        try {
            const token = localStorage.getItem('rmada_token');
            const response = await fetch('/api/vpn/stats', {
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (response.ok) {
                const stats = await response.json();
                alert(`Estatísticas VPN:\n\n${JSON.stringify(stats, null, 2)}`);
            }
        } catch (err) {
            console.error('[RoleControls] Erro ao buscar stats:', err);
            alert('Erro ao buscar estatísticas');
        }
    }

    // ==================== DEVICE HANDLERS ====================

    handleAddDevice() {
        alert('Funcionalidade: Adicionar novo dispositivo');
        // TODO: Implementar modal de adição de dispositivo
    }

    handleConfigThresholds() {
        alert('Funcionalidade: Configurar thresholds de alerta');
        // TODO: Implementar modal de configuração
    }

    async handleBackupData() {
        try {
            const token = localStorage.getItem('rmada_token');
            const response = await fetch('/api/backup', {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (response.ok) {
                alert('Backup criado com sucesso!');
            }
        } catch (err) {
            console.error('[RoleControls] Erro ao fazer backup:', err);
            alert('Erro ao fazer backup');
        }
    }

    async handleResetData() {
        if (!confirm('ATENÇÃO: Isso apagará todos os dados armazenados!\n\nTem certeza?')) return;

        try {
            const token = localStorage.getItem('rmada_token');
            const response = await fetch('/api/data/reset', {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (response.ok) {
                alert('Dados apagados!');
                location.reload();
            }
        } catch (err) {
            console.error('[RoleControls] Erro ao resetar dados:', err);
            alert('Erro ao resetar dados');
        }
    }

    // ==================== ADMIN HANDLERS ====================

    handleViewLogs() {
        alert('Funcionalidade: Visualizar logs do sistema');
        // TODO: Implementar visualizador de logs
    }

    handleSettings() {
        alert('Funcionalidade: Configurações do sistema');
        // TODO: Implementar painel de configurações
    }

    handleManageUsers() {
        alert('Funcionalidade: Gerenciar usuários');
        // TODO: Implementar gerenciador de usuários
    }

    handleLogout() {
        if (confirm('Deseja fazer logout?')) {
            localStorage.removeItem('rmada_token');
            localStorage.removeItem('rmada_role');
            location.reload();
        }
    }

    // ==================== UTILITÁRIOS ====================

    updateVPNStatus(status) {
        const vpnStatusEl = document.getElementById('vpnStatus');
        if (vpnStatusEl) {
            vpnStatusEl.innerHTML = status.connected ? '● Conectado' : '● Desconectado';
            vpnStatusEl.style.color = status.connected ? '#4CAF50' : '#f44336';
        }

        const vpnPeersEl = document.getElementById('vpnPeers');
        if (vpnPeersEl) {
            vpnPeersEl.textContent = status.peers || 0;
        }

        const vpnThroughputEl = document.getElementById('vpnThroughput');
        if (vpnThroughputEl) {
            vpnThroughputEl.textContent = (status.throughput || 0) + ' Mbps';
        }

        const vpnUptimeEl = document.getElementById('vpnUptime');
        if (vpnUptimeEl) {
            vpnUptimeEl.textContent = status.uptime || '--:--:--';
        }
    }

    addDeviceToList(deviceId, deviceName, status) {
        const devicesList = document.getElementById('devicesList');
        if (!devicesList) return;

        const deviceCard = document.createElement('div');
        deviceCard.style.cssText = 'background:#e8f5e9; padding:10px; border-radius:4px; text-align:center; border:1px solid #4CAF50; cursor:pointer;';
        deviceCard.innerHTML = `
            <div style="font-weight:bold; font-size:0.9em;">📍 ${deviceName}</div>
            <div style="font-size:0.8em; color:#666; margin-top:5px;">ID: ${deviceId}</div>
            <div style="font-size:0.8em; color:${status === 'online' ? '#4CAF50' : '#f44336'}; margin-top:3px;">
                ${status === 'online' ? '✅ Online' : '❌ Offline'}
            </div>
        `;
        deviceCard.addEventListener('click', () => alert(`Detalhes do dispositivo: ${deviceName}`));
        
        devicesList.appendChild(deviceCard);
    }
}

// Inicializar quando o documento estiver pronto
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        window.roleControls = new RoleControls();
    });
} else {
    window.roleControls = new RoleControls();
}
