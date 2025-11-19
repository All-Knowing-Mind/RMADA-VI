/**
 * HEALTH CHECK & AUTO-REPAIR SYSTEM
 * 
 * Monitora a saúde geral do sistema:
 * - Status do Website
 * - APIs disponíveis
 * - Conexão WebSocket
 * - Status VPN
 * - Dispositivos LoRa conectados
 * - Conectividade com dispositivos
 * 
 * Auto-corrigi erros detectados automaticamente
 */

const EventEmitter = require('events');
const fs = require('fs');
const path = require('path');

class HealthCheck extends EventEmitter {
    constructor(options = {}) {
        super();
        
        this.config = {
            checkInterval: options.checkInterval || 10000, // 10 segundos
            maxRetries: options.maxRetries || 3,
            retryDelay: options.retryDelay || 2000,
            enableAutoRepair: options.enableAutoRepair !== false,
            logPath: options.logPath || path.join(__dirname, 'logs', 'health-check.log'),
            ...options
        };

        // Estado de saúde
        this.health = {
            website: { status: 'checking', lastCheck: null, errors: [] },
            apis: { status: 'checking', lastCheck: null, errors: [] },
            websocket: { status: 'checking', lastCheck: null, errors: [] },
            vpn: { status: 'checking', lastCheck: null, errors: [] },
            devices: { status: 'checking', lastCheck: null, errors: [], count: 0 },
            connectivity: { status: 'checking', lastCheck: null, errors: [] },
            overall: 'checking',
            lastRepair: null,
            repairLog: []
        };

        // Histórico de eventos
        this.eventLog = [];
        this.maxLogSize = 1000;

        // Timers
        this.checkTimer = null;
        this.autoRepairTimer = null;

        // Callbacks do servidor
        this.callbacks = {};

        this.ensureLogDirectory();
    }

    // ==================== LIFECYCLE ====================

    start() {
        console.log('[HealthCheck] Iniciando monitoramento de saúde do sistema...');
        
        // Executar check inicial
        this.runFullCheck();
        
        // Agendar checks periódicos
        this.checkTimer = setInterval(() => this.runFullCheck(), this.config.checkInterval);
        
        // Agendar auto-repair
        if (this.config.enableAutoRepair) {
            this.autoRepairTimer = setInterval(() => this.attemptAutoRepair(), 30000); // A cada 30s
        }

        this.logEvent('system', 'Health check iniciado', 'info');
        return true;
    }

    stop() {
        console.log('[HealthCheck] Parando monitoramento de saúde...');
        
        if (this.checkTimer) clearInterval(this.checkTimer);
        if (this.autoRepairTimer) clearInterval(this.autoRepairTimer);

        this.logEvent('system', 'Health check parado', 'info');
        return true;
    }

    // ==================== MAIN CHECK ROUTINE ====================

    async runFullCheck() {
        try {
            console.log('[HealthCheck] Executando verificação completa...');

            // Executar checks em paralelo
            await Promise.all([
                this.checkWebsite(),
                this.checkAPIs(),
                this.checkWebSocket(),
                this.checkVPN(),
                this.checkDevices(),
                this.checkConnectivity()
            ]);

            // Calcular status geral
            this.updateOverallStatus();

            // Emitir evento com resultado
            this.emit('check-complete', this.getHealthReport());

            return this.health;

        } catch (err) {
            console.error('[HealthCheck] Erro durante check:', err);
            this.logEvent('error', `Erro em check completo: ${err.message}`, 'error');
            return this.health;
        }
    }

    // ==================== CHECKS ESPECÍFICOS ====================

    async checkWebsite() {
        try {
            const start = Date.now();
            
            // Verificar se servidor está respondendo
            if (this.callbacks.getServerStatus) {
                const status = await this.callbacks.getServerStatus();
                
                if (status && status.uptime !== undefined) {
                    this.health.website = {
                        status: 'healthy',
                        lastCheck: new Date(),
                        uptime: status.uptime,
                        memory: status.memory,
                        errors: []
                    };
                    
                    this.logEvent('website', `Website saudável - Uptime: ${status.uptime}ms`, 'success');
                } else {
                    throw new Error('Servidor não respondeu');
                }
            }

        } catch (err) {
            this.health.website = {
                status: 'unhealthy',
                lastCheck: new Date(),
                errors: [err.message]
            };
            
            this.logEvent('website', `Website unhealthy: ${err.message}`, 'error');
        }
    }

    async checkAPIs() {
        const apis = [
            { name: '/api/health', path: '/api/health' },
            { name: '/api/devices', path: '/api/devices' },
            { name: '/api/vpn/stats', path: '/api/vpn/stats' },
            { name: '/api/ips', path: '/api/ips' }
        ];

        const results = [];
        
        for (const api of apis) {
            try {
                if (this.callbacks.checkAPI) {
                    const ok = await this.callbacks.checkAPI(api.path);
                    results.push({ api: api.name, ok, time: Date.now() });
                }
            } catch (err) {
                results.push({ api: api.name, ok: false, error: err.message });
            }
        }

        const healthy = results.filter(r => r.ok).length;
        const total = results.length;

        this.health.apis = {
            status: healthy === total ? 'healthy' : (healthy > 0 ? 'degraded' : 'unhealthy'),
            lastCheck: new Date(),
            healthy,
            total,
            details: results,
            errors: results.filter(r => !r.ok).map(r => r.api)
        };

        this.logEvent('apis', `APIs: ${healthy}/${total} saudáveis`, healthy === total ? 'success' : 'warning');
    }

    async checkWebSocket() {
        try {
            if (this.callbacks.getWebSocketStatus) {
                const status = await this.callbacks.getWebSocketStatus();
                
                if (status && status.connected !== undefined) {
                    this.health.websocket = {
                        status: status.connected ? 'healthy' : 'unhealthy',
                        lastCheck: new Date(),
                        connected: status.connected,
                        clients: status.clients || 0,
                        errors: []
                    };

                    this.logEvent('websocket', `WebSocket: ${status.clients} clientes conectados`, 'success');
                }
            }

        } catch (err) {
            this.health.websocket = {
                status: 'unhealthy',
                lastCheck: new Date(),
                errors: [err.message]
            };

            this.logEvent('websocket', `WebSocket unhealthy: ${err.message}`, 'error');
        }
    }

    async checkVPN() {
        try {
            if (this.callbacks.getVPNStatus) {
                const status = await this.callbacks.getVPNStatus();
                
                if (status && status.running !== undefined) {
                    this.health.vpn = {
                        status: status.running ? 'healthy' : 'unhealthy',
                        lastCheck: new Date(),
                        running: status.running,
                        peers: status.peers || 0,
                        throughput: status.throughput || 0,
                        uptime: status.uptime || 0,
                        errors: []
                    };

                    this.logEvent('vpn', `VPN: ${status.peers} peers, Throughput: ${status.throughput} Mbps`, 'success');
                } else {
                    throw new Error('VPN não respondeu');
                }
            }

        } catch (err) {
            this.health.vpn = {
                status: 'unhealthy',
                lastCheck: new Date(),
                errors: [err.message]
            };

            this.logEvent('vpn', `VPN unhealthy: ${err.message}`, 'error');
        }
    }

    async checkDevices() {
        try {
            if (this.callbacks.getConnectedDevices) {
                const devices = await this.callbacks.getConnectedDevices();
                
                const errors = devices.filter(d => d.status === 'error').map(d => d.id);
                
                this.health.devices = {
                    status: errors.length === 0 ? 'healthy' : (devices.length > 0 ? 'degraded' : 'unhealthy'),
                    lastCheck: new Date(),
                    count: devices.length,
                    devices: devices,
                    errors: errors
                };

                this.logEvent('devices', `Dispositivos: ${devices.length} conectados, ${errors.length} com erro`, 
                    errors.length === 0 ? 'success' : 'warning');
            }

        } catch (err) {
            this.health.devices = {
                status: 'unhealthy',
                lastCheck: new Date(),
                count: 0,
                devices: [],
                errors: [err.message]
            };

            this.logEvent('devices', `Dispositivos unhealthy: ${err.message}`, 'error');
        }
    }

    async checkConnectivity() {
        try {
            if (this.callbacks.testConnectivity) {
                const results = await this.callbacks.testConnectivity();
                
                const failed = Object.entries(results).filter(([_, ok]) => !ok).map(([k]) => k);
                const total = Object.keys(results).length;

                this.health.connectivity = {
                    status: failed.length === 0 ? 'healthy' : (total - failed.length > 0 ? 'degraded' : 'unhealthy'),
                    lastCheck: new Date(),
                    total,
                    passed: total - failed.length,
                    details: results,
                    errors: failed
                };

                this.logEvent('connectivity', `Conectividade: ${total - failed.length}/${total} testes OK`, 
                    failed.length === 0 ? 'success' : 'warning');
            }

        } catch (err) {
            this.health.connectivity = {
                status: 'unhealthy',
                lastCheck: new Date(),
                errors: [err.message]
            };

            this.logEvent('connectivity', `Conectividade unhealthy: ${err.message}`, 'error');
        }
    }

    // ==================== AUTO-REPAIR ====================

    async attemptAutoRepair() {
        const issues = this.detectIssues();

        if (issues.length === 0) return;

        console.log(`[HealthCheck] Detectados ${issues.length} problemas. Tentando reparar...`);

        for (const issue of issues) {
            await this.repairIssue(issue);
        }
    }

    detectIssues() {
        const issues = [];

        // Detectar APIs não saudáveis
        if (this.health.apis.status === 'unhealthy') {
            issues.push({ type: 'api', severity: 'high', description: 'APIs indisponíveis' });
        }

        // Detectar VPN com problemas
        if (this.health.vpn.status === 'unhealthy') {
            issues.push({ type: 'vpn', severity: 'critical', description: 'VPN desconectada' });
        }

        // Detectar dispositivos desconectados
        if (this.health.devices.errors && this.health.devices.errors.length > 0) {
            issues.push({ 
                type: 'device', 
                severity: 'medium', 
                description: `${this.health.devices.errors.length} dispositivos com erro`,
                devices: this.health.devices.errors
            });
        }

        // Detectar problemas de conectividade
        if (this.health.connectivity.status === 'unhealthy') {
            issues.push({ type: 'connectivity', severity: 'high', description: 'Problemas de conectividade' });
        }

        return issues;
    }

    async repairIssue(issue) {
        try {
            console.log(`[HealthCheck] Reparando: ${issue.description}`);

            switch (issue.type) {
                case 'vpn':
                    await this.repairVPN();
                    break;
                case 'api':
                    await this.repairAPIs();
                    break;
                case 'device':
                    await this.repairDevices(issue.devices);
                    break;
                case 'connectivity':
                    await this.repairConnectivity();
                    break;
            }

            this.health.lastRepair = {
                type: issue.type,
                time: new Date(),
                status: 'success'
            };

            this.health.repairLog.push({
                timestamp: new Date(),
                issue: issue.description,
                status: 'success'
            });

            this.logEvent('repair', `✅ Reparado: ${issue.description}`, 'success');

        } catch (err) {
            console.error(`[HealthCheck] Erro ao reparar ${issue.type}:`, err);
            
            this.health.lastRepair = {
                type: issue.type,
                time: new Date(),
                status: 'failed',
                error: err.message
            };

            this.health.repairLog.push({
                timestamp: new Date(),
                issue: issue.description,
                status: 'failed',
                error: err.message
            });

            this.logEvent('repair', `❌ Falha ao reparar: ${issue.description}`, 'error');
        }
    }

    async repairVPN() {
        if (this.callbacks.repairVPN) {
            await this.callbacks.repairVPN();
        }
    }

    async repairAPIs() {
        if (this.callbacks.restartAPIs) {
            await this.callbacks.restartAPIs();
        }
    }

    async repairDevices(deviceIds) {
        if (this.callbacks.reconnectDevices) {
            await this.callbacks.reconnectDevices(deviceIds);
        }
    }

    async repairConnectivity() {
        if (this.callbacks.fixConnectivity) {
            await this.callbacks.fixConnectivity();
        }
    }

    // ==================== STATUS REPORTING ====================

    updateOverallStatus() {
        const statuses = [
            this.health.website.status,
            this.health.apis.status,
            this.health.websocket.status,
            this.health.vpn.status,
            this.health.devices.status,
            this.health.connectivity.status
        ];

        if (statuses.includes('unhealthy')) {
            this.health.overall = 'unhealthy';
        } else if (statuses.includes('degraded')) {
            this.health.overall = 'degraded';
        } else {
            this.health.overall = 'healthy';
        }
    }

    getHealthReport() {
        return {
            timestamp: new Date(),
            overall: this.health.overall,
            website: this.health.website.status,
            apis: this.health.apis.status,
            websocket: this.health.websocket.status,
            vpn: this.health.vpn.status,
            devices: this.health.devices.status,
            connectivity: this.health.connectivity.status,
            deviceCount: this.health.devices.count,
            lastRepair: this.health.lastRepair,
            fullHealth: this.health
        };
    }

    getDetailedReport() {
        return {
            timestamp: new Date(),
            health: this.health,
            eventLog: this.eventLog.slice(-50),
            repairLog: this.health.repairLog.slice(-20)
        };
    }

    // ==================== LOGGING ====================

    ensureLogDirectory() {
        const dir = path.dirname(this.config.logPath);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
    }

    logEvent(component, message, level = 'info') {
        const event = {
            timestamp: new Date(),
            component,
            message,
            level
        };

        this.eventLog.push(event);

        // Manter tamanho máximo do log
        if (this.eventLog.length > this.maxLogSize) {
            this.eventLog = this.eventLog.slice(-this.maxLogSize);
        }

        // Salvar em arquivo
        const logLine = `[${event.timestamp.toISOString()}] [${component.toUpperCase()}] [${level.toUpperCase()}] ${message}\n`;
        
        try {
            fs.appendFileSync(this.config.logPath, logLine);
        } catch (err) {
            console.error('Erro ao salvar log:', err);
        }

        // Log em console
        const colors = {
            success: '\x1b[32m',
            error: '\x1b[31m',
            warning: '\x1b[33m',
            info: '\x1b[36m'
        };

        const color = colors[level] || '';
        const reset = '\x1b[0m';
        console.log(`${color}[${component}] ${message}${reset}`);
    }

    getEventLog() {
        return this.eventLog.slice(-100);
    }

    // ==================== REGISTERING CALLBACKS ====================

    registerCallback(name, fn) {
        this.callbacks[name] = fn;
    }

    registerCallbacks(callbacks) {
        Object.assign(this.callbacks, callbacks);
    }

    // ==================== UTILS ====================

    isHealthy() {
        return this.health.overall === 'healthy';
    }

    isDegraded() {
        return this.health.overall === 'degraded';
    }

    isUnhealthy() {
        return this.health.overall === 'unhealthy';
    }

    getStatus() {
        return this.health.overall;
    }
}

module.exports = HealthCheck;
