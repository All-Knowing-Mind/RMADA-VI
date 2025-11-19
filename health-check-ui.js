/**
 * HEALTH CHECK & IP MANAGER UI CONTROLLER
 * Conecta o dashboard ao backend via WebSocket e fetch
 */

class HealthCheckUI {
    constructor() {
        this.updateInterval = 10000; // 10 segundos
        this.healthCheckTimer = null;
        this.currentHealth = null;
        this.currentIPStatus = null;
        
        this.init();
    }

    init() {
        console.log('[HealthCheckUI] Inicializando...');
        
        // Verificar role
        const role = localStorage.getItem('rmada_role');
        if (!role || (role !== 'owner' && role !== 'defense')) {
            console.log('[HealthCheckUI] Acesso restrito para role:', role);
            return; // Não mostrar para público
        }

        // Mostrar painel para owner + defense
        this.showHealthPanel(role);

        // Se é owner, mostrar também IP manager
        if (role === 'owner') {
            this.showIPManagerPanel();
        }

        // Registrar event listeners
        this.setupEventListeners();

        // Iniciar atualizações periódicas
        this.startAutoUpdate();

        // Fazer check inicial
        this.updateHealth();
        this.updateIPStatus();
    }

    // ==================== INITIALIZATION ====================

    showHealthPanel(role) {
        const panel = document.getElementById('healthCheckPanel');
        if (panel) {
            panel.style.display = 'block';
            console.log('[HealthCheckUI] Health panel mostrado para:', role);
        }
    }

    showIPManagerPanel() {
        const panel = document.getElementById('ipManagerPanel');
        if (panel) {
            panel.style.display = 'block';
            console.log('[HealthCheckUI] IP manager panel mostrado');
        }
    }

    setupEventListeners() {
        // Health Check Buttons
        const forceCheckBtn = document.getElementById('forceHealthCheckBtn');
        if (forceCheckBtn) {
            forceCheckBtn.addEventListener('click', () => this.updateHealth());
        }

        const detailedReportBtn = document.getElementById('viewDetailedReportBtn');
        if (detailedReportBtn) {
            detailedReportBtn.addEventListener('click', () => this.showDetailedReport());
        }

        const problemsBtn = document.getElementById('clearErrorsBtn');
        if (problemsBtn) {
            problemsBtn.addEventListener('click', () => this.showProblems());
        }

        const diagnosticsBtn = document.getElementById('systemDiagnosticsBtn');
        if (diagnosticsBtn) {
            diagnosticsBtn.addEventListener('click', () => this.runDiagnostics());
        }

        // IP Manager Buttons
        const refreshIPBtn = document.getElementById('refreshIPStatusBtn');
        if (refreshIPBtn) {
            refreshIPBtn.addEventListener('click', () => this.updateIPStatus());
        }

        const networkReportBtn = document.getElementById('viewNetworkReportBtn');
        if (networkReportBtn) {
            networkReportBtn.addEventListener('click', () => this.showNetworkReport());
        }

        const cleanupBtn = document.getElementById('cleanupExpiredIPsBtn');
        if (cleanupBtn) {
            cleanupBtn.addEventListener('click', () => this.cleanupExpiredIPs());
        }
    }

    startAutoUpdate() {
        this.healthCheckTimer = setInterval(() => {
            this.updateHealth();
            this.updateIPStatus();
        }, this.updateInterval);

        console.log('[HealthCheckUI] Auto-update iniciado a cada ' + this.updateInterval + 'ms');
    }

    // ==================== HEALTH CHECK UPDATES ====================

    async updateHealth() {
        try {
            const token = localStorage.getItem('rmada_token');
            if (!token) return;

            const response = await fetch('/api/health', {
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (!response.ok) throw new Error('Failed to fetch health');

            const data = await response.json();
            this.currentHealth = data;
            this.renderHealthStatus();

        } catch (err) {
            console.error('[HealthCheckUI] Erro ao atualizar saúde:', err);
        }
    }

    renderHealthStatus() {
        if (!this.currentHealth) return;

        const overall = this.currentHealth.overall;
        const statusEl = document.getElementById('statusText');
        const iconEl = document.getElementById('statusIcon');
        const lastCheckEl = document.getElementById('lastCheckTime');

        // Atualizar status geral
        if (statusEl) {
            if (overall === 'healthy') {
                statusEl.textContent = '✅ Sistema Saudável';
                iconEl.textContent = '●';
                iconEl.style.color = '#4CAF50';
            } else if (overall === 'degraded') {
                statusEl.textContent = '⚠️ Sistema Degradado';
                iconEl.textContent = '●';
                iconEl.style.color = '#FF9800';
            } else {
                statusEl.textContent = '❌ Sistema Offline';
                iconEl.textContent = '●';
                iconEl.style.color = '#f44336';
            }
        }

        // Atualizar hora
        if (lastCheckEl) {
            const time = new Date(this.currentHealth.timestamp);
            lastCheckEl.textContent = time.toLocaleTimeString();
        }

        // Atualizar componentes
        this.updateComponentStatus('Website', this.currentHealth.website);
        this.updateComponentStatus('APIs', this.currentHealth.apis);
        this.updateComponentStatus('WebSocket', this.currentHealth.websocket);
        this.updateComponentStatus('VPN', this.currentHealth.vpn);
        this.updateComponentStatus('Devices', this.currentHealth.devices);
        this.updateComponentStatus('Connectivity', this.currentHealth.connectivity);

        // Atualizar métricas
        this.updateMetrics();

        // Atualizar log de eventos
        this.updateEventLog();

        // Mostrar histórico de reparos se houver
        if (this.currentHealth.fullHealth.lastRepair) {
            this.updateRepairStatus();
        }
    }

    updateComponentStatus(component, status) {
        const el = document.getElementById('component' + component);
        if (!el) return;

        const statusClass = status === 'healthy' ? 'healthy' : (status === 'degraded' ? 'degraded' : 'unhealthy');
        const statusText = status === 'healthy' ? '✅ OK' : (status === 'degraded' ? '⚠️ DEGRADED' : '❌ ERROR');

        el.textContent = statusText;
        el.className = 'component-status ' + statusClass;
    }

    updateMetrics() {
        const health = this.currentHealth.fullHealth;

        // Dispositivos
        const devCountEl = document.getElementById('metricsDevicesCount');
        if (devCountEl) {
            devCountEl.textContent = health.devices?.count || 0;
        }

        // APIs
        const apisEl = document.getElementById('metricsAPIsHealth');
        if (apisEl && health.apis?.details) {
            const healthy = health.apis.details.filter(d => d.ok).length;
            const total = health.apis.details.length;
            apisEl.textContent = `${healthy}/${total}`;
        }

        // Uptime
        const uptimeEl = document.getElementById('metricsUptime');
        if (uptimeEl && health.website?.uptime) {
            const ms = health.website.uptime;
            const seconds = Math.floor(ms / 1000);
            const minutes = Math.floor(seconds / 60);
            const hours = Math.floor(minutes / 60);
            uptimeEl.textContent = `${hours}h ${minutes % 60}m`;
        }

        // Memory
        const memEl = document.getElementById('metricsMemory');
        if (memEl && health.website?.memory) {
            const mb = (health.website.memory / 1024 / 1024).toFixed(0);
            memEl.textContent = `${mb} MB`;
        }
    }

    updateEventLog() {
        const logEl = document.getElementById('eventsLog');
        if (!logEl || !this.currentHealth.fullHealth?.eventLog) return;

        const events = this.currentHealth.fullHealth.eventLog.slice(-10);
        
        if (events.length === 0) {
            logEl.innerHTML = '<div style="color:#999;">Nenhum evento registrado</div>';
            return;
        }

        logEl.innerHTML = events.map(event => {
            const time = new Date(event.timestamp).toLocaleTimeString();
            const color = event.level === 'error' ? '#f44336' : (event.level === 'warning' ? '#FF9800' : '#4CAF50');
            return `<div style="color:${color}; margin-bottom:3px;">
                [${time}] <strong>${event.component}</strong>: ${event.message}
            </div>`;
        }).join('');
    }

    updateRepairStatus() {
        const divEl = document.getElementById('repairStatusDiv');
        const infoEl = document.getElementById('lastRepairInfo');
        const historyEl = document.getElementById('repairHistoryList');

        if (!divEl) return;

        const lastRepair = this.currentHealth.fullHealth.lastRepair;
        if (lastRepair) {
            divEl.style.display = 'block';

            const time = new Date(lastRepair.time).toLocaleTimeString();
            const status = lastRepair.status === 'success' ? '✅ Sucesso' : '❌ Falha';
            infoEl.textContent = `${status} - ${lastRepair.type} - ${time}`;

            // Histórico
            const repairLog = this.currentHealth.fullHealth.repairLog;
            if (repairLog && repairLog.length > 0) {
                historyEl.innerHTML = repairLog.slice(-5).map(r => {
                    const status = r.status === 'success' ? '✅' : '❌';
                    return `<div style="margin-bottom:5px;">${status} ${r.issue}</div>`;
                }).join('');
            }
        }
    }

    showDetailedReport() {
        if (!this.currentHealth) {
            alert('Dados de saúde ainda não disponíveis');
            return;
        }

        const report = JSON.stringify(this.currentHealth.fullHealth, null, 2);
        const newWindow = window.open('', '', 'width=800,height=600');
        newWindow.document.write(`<pre style="font-family:monospace; font-size:12px; white-space:pre-wrap;">${report}</pre>`);
    }

    showProblems() {
        if (!this.currentHealth) {
            alert('Dados de saúde ainda não disponíveis');
            return;
        }

        const problems = [];
        const health = this.currentHealth.fullHealth;

        if (health.website?.errors?.length > 0) {
            problems.push(`❌ Website: ${health.website.errors.join(', ')}`);
        }

        if (health.apis?.errors?.length > 0) {
            problems.push(`❌ APIs: ${health.apis.errors.join(', ')}`);
        }

        if (health.devices?.errors?.length > 0) {
            problems.push(`❌ Dispositivos: ${health.devices.errors.join(', ')}`);
        }

        if (health.connectivity?.errors?.length > 0) {
            problems.push(`❌ Conectividade: ${health.connectivity.errors.join(', ')}`);
        }

        if (problems.length === 0) {
            alert('✅ Nenhum problema detectado!');
        } else {
            alert('Problemas detectados:\n\n' + problems.join('\n'));
        }
    }

    async runDiagnostics() {
        try {
            const token = localStorage.getItem('rmada_token');
            if (!token) return;

            const response = await fetch('/api/health/detailed', {
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (!response.ok) throw new Error('Failed to fetch diagnostics');

            const data = await response.json();
            
            const diagnostic = `
DIAGNÓSTICO DO SISTEMA
=======================
Timestamp: ${new Date(data.timestamp).toLocaleString()}

SAÚDE GERAL:
- Website: ${data.health.website.status}
- APIs: ${data.health.apis.status}
- WebSocket: ${data.health.websocket.status}
- VPN: ${data.health.vpn.status}
- Dispositivos: ${data.health.devices.status}
- Conectividade: ${data.health.connectivity.status}

DISPOSITIVOS: ${data.health.devices.count} conectados
${data.health.devices.errors.length > 0 ? `Erros: ${data.health.devices.errors.join(', ')}` : 'Sem erros'}

EVENTOS RECENTES:
${data.eventLog.slice(-10).map(e => `[${e.component}] ${e.message}`).join('\n')}

REPAROS REALIZADOS:
${data.repairLog.length > 0 ? data.repairLog.slice(-5).map(r => `${r.timestamp}: ${r.issue} - ${r.status}`).join('\n') : 'Nenhum'}
            `;

            alert(diagnostic);

        } catch (err) {
            console.error('[HealthCheckUI] Erro no diagnóstico:', err);
            alert('Erro ao executar diagnóstico: ' + err.message);
        }
    }

    // ==================== IP MANAGER UPDATES ====================

    async updateIPStatus() {
        try {
            const token = localStorage.getItem('rmada_token');
            if (!token) return;

            const [allocResponse, statsResponse] = await Promise.all([
                fetch('/api/ips/allocations', { headers: { 'Authorization': `Bearer ${token}` } }),
                fetch('/api/ips/statistics', { headers: { 'Authorization': `Bearer ${token}` } })
            ]);

            if (!allocResponse.ok || !statsResponse.ok) throw new Error('Failed to fetch IP status');

            const allocData = await allocResponse.json();
            const statsData = await statsResponse.json();

            this.currentIPStatus = { allocations: allocData.allocations, stats: statsData };
            this.renderIPStatus();

        } catch (err) {
            console.error('[HealthCheckUI] Erro ao atualizar IP:', err);
        }
    }

    renderIPStatus() {
        if (!this.currentIPStatus) return;

        const { allocations, stats } = this.currentIPStatus;

        // Atualizar contador
        const countEl = document.getElementById('ipAllocatedCount');
        if (countEl) {
            const totalIPs = stats.utilizationPercent ? Math.round((allocations.length / (stats.utilizationPercent / 100))) : 254;
            countEl.textContent = `${allocations.length}/${totalIPs}`;
        }

        // Atualizar utilização
        const utilEl = document.getElementById('ipUtilization');
        if (utilEl) {
            utilEl.textContent = `${stats.utilizationPercent}%`;
        }

        // Renderizar tabela de alocações
        this.renderAllocationTable(allocations);

        // Buscar e renderizar ARP table
        this.updateARPTable();

        // Verificar conflitos
        this.checkIPConflicts();
    }

    renderAllocationTable(allocations) {
        const tableEl = document.getElementById('ipAllocationTable');
        if (!tableEl) return;

        if (allocations.length === 0) {
            tableEl.innerHTML = '<div style="color:#999; text-align:center; padding:20px;">Nenhuma alocação</div>';
            return;
        }

        let html = `<table style="width:100%; border-collapse:collapse; font-size:0.9em;">
            <thead style="background:#f5f5f5;">
                <tr style="border-bottom:1px solid #ddd;">
                    <th style="padding:8px; text-align:left;">IP</th>
                    <th style="padding:8px; text-align:left;">Dispositivo</th>
                    <th style="padding:8px; text-align:left;">Expira</th>
                </tr>
            </thead>
            <tbody>`;

        allocations.forEach(alloc => {
            const expireTime = new Date(alloc.leaseExpires).toLocaleTimeString();
            html += `<tr style="border-bottom:1px solid #eee;">
                <td style="padding:8px;"><code>${alloc.ip}</code></td>
                <td style="padding:8px;">${alloc.deviceId}</td>
                <td style="padding:8px;">${expireTime}</td>
            </tr>`;
        });

        html += '</tbody></table>';
        tableEl.innerHTML = html;
    }

    async updateARPTable() {
        try {
            const token = localStorage.getItem('rmada_token');
            if (!token) return;

            const response = await fetch('/api/ips/arp-table', {
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (!response.ok) return;

            const data = await response.json();
            this.renderARPTable(data.arpTable);

        } catch (err) {
            console.error('[HealthCheckUI] Erro ao buscar ARP:', err);
        }
    }

    renderARPTable(arpTable) {
        const divEl = document.getElementById('arpTableDiv');
        if (!divEl) return;

        if (arpTable.length === 0) {
            divEl.innerHTML = '<div style="color:#999; text-align:center; padding:20px;">Nenhuma entrada ARP</div>';
            return;
        }

        let html = `<table style="width:100%; border-collapse:collapse; font-size:0.85em;">
            <thead style="background:#f5f5f5;">
                <tr style="border-bottom:1px solid #ddd;">
                    <th style="padding:6px; text-align:left;">MAC Address</th>
                    <th style="padding:6px; text-align:left;">IP Address</th>
                    <th style="padding:6px; text-align:left;">Verificado</th>
                </tr>
            </thead>
            <tbody>`;

        arpTable.forEach(entry => {
            const verified = entry.verified ? '✅' : '❌';
            html += `<tr style="border-bottom:1px solid #eee;">
                <td style="padding:6px;"><code style="font-size:0.8em;">${entry.macAddress}</code></td>
                <td style="padding:6px;"><code>${entry.ipAddress}</code></td>
                <td style="padding:6px;">${verified}</td>
            </tr>`;
        });

        html += '</tbody></table>';
        divEl.innerHTML = html;
    }

    async checkIPConflicts() {
        try {
            const token = localStorage.getItem('rmada_token');
            if (!token) return;

            const response = await fetch('/api/ips/conflicts', {
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (!response.ok) return;

            const data = await response.json();
            
            const divEl = document.getElementById('ipConflictsDiv');
            const listEl = document.getElementById('ipConflictsList');

            if (data.conflicts.length > 0) {
                divEl.style.display = 'block';
                listEl.innerHTML = data.conflicts.map(c => 
                    `<div style="margin-bottom:5px;">⚠️ ${c.message}</div>`
                ).join('');
            } else {
                divEl.style.display = 'none';
            }

        } catch (err) {
            console.error('[HealthCheckUI] Erro ao verificar conflitos:', err);
        }
    }

    async showNetworkReport() {
        try {
            const token = localStorage.getItem('rmada_token');
            if (!token) return;

            const response = await fetch('/api/ips/network-report', {
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (!response.ok) throw new Error('Failed to fetch network report');

            const data = await response.json();

            const report = JSON.stringify(data, null, 2);
            const newWindow = window.open('', '', 'width=800,height=600');
            newWindow.document.write(`<pre style="font-family:monospace; font-size:12px; white-space:pre-wrap;">${report}</pre>`);

        } catch (err) {
            console.error('[HealthCheckUI] Erro:', err);
            alert('Erro ao buscar relatório de rede: ' + err.message);
        }
    }

    async cleanupExpiredIPs() {
        if (!confirm('Limpar IPs com lease expirado?')) return;

        try {
            const token = localStorage.getItem('rmada_token');
            if (!token) return;

            const response = await fetch('/api/ips/cleanup', {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (!response.ok) throw new Error('Failed to cleanup');

            const data = await response.json();
            alert(`✅ Limpeza concluída!\n${data.cleanedCount} IPs foram removidos.`);
            this.updateIPStatus();

        } catch (err) {
            console.error('[HealthCheckUI] Erro:', err);
            alert('Erro ao limpar IPs: ' + err.message);
        }
    }

    // ==================== CLEANUP ====================

    destroy() {
        if (this.healthCheckTimer) {
            clearInterval(this.healthCheckTimer);
        }
        console.log('[HealthCheckUI] Destruído');
    }
}

// Inicializar quando documento estiver pronto
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        window.healthCheckUI = new HealthCheckUI();
    });
} else {
    window.healthCheckUI = new HealthCheckUI();
}
