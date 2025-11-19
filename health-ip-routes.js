/**
 * HEALTH CHECK & IP MANAGER API INTEGRATION
 * 
 * Adicionar essas rotas ao server.js após importar os módulos:
 * 
 * const HealthCheck = require('./health-check');
 * const IPManager = require('./ip-manager');
 * 
 * Então registrar as rotas com: setupHealthAndIPRoutes(app, healthCheck, ipManager);
 */

function setupHealthAndIPRoutes(app, healthCheck, ipManager) {
    // ==================== HEALTH CHECK ROUTES ====================

    /**
     * GET /api/health
     * Retorna status geral de saúde do sistema
     */
    app.get('/api/health', (req, res) => {
        const report = healthCheck.getHealthReport();
        const statusCode = report.overall === 'healthy' ? 200 : (report.overall === 'degraded' ? 200 : 503);
        res.status(statusCode).json(report);
    });

    /**
     * GET /api/health/detailed
     * Retorna relatório detalhado com histórico
     * Requer autenticação de owner
     */
    app.get('/api/health/detailed', (req, res) => {
        const auth = req.headers.authorization || '';
        const token = auth.replace('Bearer ', '');
        
        // Validar token (assumindo validateToken está disponível no escopo)
        if (!global.validateHealthToken || !global.validateHealthToken(token)) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const report = healthCheck.getDetailedReport();
        res.json(report);
    });

    /**
     * POST /api/health/check
     * Força uma verificação imediata de saúde
     * Requer autenticação de owner
     */
    app.post('/api/health/check', async (req, res) => {
        const auth = req.headers.authorization || '';
        const token = auth.replace('Bearer ', '');
        
        if (!global.validateHealthToken || !global.validateHealthToken(token)) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        try {
            const result = await healthCheck.runFullCheck();
            res.json({ status: 'check-complete', health: result });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    /**
     * GET /api/health/components
     * Retorna status de cada componente individual
     */
    app.get('/api/health/components', (req, res) => {
        res.json({
            website: healthCheck.health.website,
            apis: healthCheck.health.apis,
            websocket: healthCheck.health.websocket,
            vpn: healthCheck.health.vpn,
            devices: healthCheck.health.devices,
            connectivity: healthCheck.health.connectivity
        });
    });

    /**
     * GET /api/health/events
     * Retorna últimos eventos de saúde
     */
    app.get('/api/health/events', (req, res) => {
        const limit = parseInt(req.query.limit || '50');
        const events = healthCheck.getEventLog().slice(-limit);
        res.json({ events, total: events.length });
    });

    /**
     * GET /api/health/repairs
     * Retorna histórico de auto-reparos realizados
     */
    app.get('/api/health/repairs', (req, res) => {
        res.json({
            lastRepair: healthCheck.health.lastRepair,
            repairLog: healthCheck.health.repairLog.slice(-20)
        });
    });

    // ==================== IP MANAGER ROUTES ====================

    /**
     * POST /api/ips/allocate
     * Aloca um novo IP para um dispositivo
     * Body: { deviceId, macAddress }
     */
    app.post('/api/ips/allocate', (req, res) => {
        const auth = req.headers.authorization || '';
        const token = auth.replace('Bearer ', '');
        
        if (!global.validateHealthToken || !global.validateHealthToken(token)) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const { deviceId, macAddress } = req.body;

        if (!deviceId || !macAddress) {
            return res.status(400).json({ error: 'deviceId and macAddress required' });
        }

        try {
            const allocatedIP = ipManager.allocateIP(deviceId, macAddress);

            if (!allocatedIP) {
                return res.status(503).json({ error: 'No available IPs' });
            }

            res.json({
                status: 'allocated',
                ip: allocatedIP,
                deviceId,
                gateway: ipManager.config.gatewayIP,
                networkPrefix: ipManager.config.networkPrefix
            });

        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    /**
     * POST /api/ips/release
     * Libera um IP previamente alocado
     * Body: { deviceId } ou { ip }
     */
    app.post('/api/ips/release', (req, res) => {
        const auth = req.headers.authorization || '';
        const token = auth.replace('Bearer ', '');
        
        if (!global.validateHealthToken || !global.validateHealthToken(token)) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const { deviceId, ip } = req.body;
        const target = deviceId || ip;

        if (!target) {
            return res.status(400).json({ error: 'deviceId or ip required' });
        }

        try {
            const released = ipManager.releaseIP(target);

            res.json({
                status: released ? 'released' : 'not-found',
                target
            });

        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    /**
     * GET /api/ips/allocations
     * Retorna todas as alocações de IP ativas
     */
    app.get('/api/ips/allocations', (req, res) => {
        try {
            const allocations = ipManager.getAllAllocations();
            res.json({ allocations, total: allocations.length });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    /**
     * GET /api/ips/device/:deviceId
     * Retorna o IP alocado para um dispositivo específico
     */
    app.get('/api/ips/device/:deviceId', (req, res) => {
        try {
            const { deviceId } = req.params;
            const ip = ipManager.getDeviceIP(deviceId);

            if (!ip) {
                return res.status(404).json({ error: 'Device not found' });
            }

            res.json({ deviceId, ip });

        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    /**
     * POST /api/ips/renew/:ip
     * Renova o lease de um IP
     */
    app.post('/api/ips/renew/:ip', (req, res) => {
        const auth = req.headers.authorization || '';
        const token = auth.replace('Bearer ', '');
        
        if (!global.validateHealthToken || !global.validateHealthToken(token)) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        try {
            const { ip } = req.params;
            const renewed = ipManager.renewLease(ip);

            res.json({
                status: renewed ? 'renewed' : 'not-found',
                ip
            });

        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    /**
     * GET /api/ips/arp-table
     * Retorna tabela ARP (MAC -> IP mapping)
     */
    app.get('/api/ips/arp-table', (req, res) => {
        try {
            const arpTable = ipManager.getARPTable();
            res.json({ arpTable, total: arpTable.length });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    /**
     * GET /api/ips/statistics
     * Retorna estatísticas de uso de IP
     */
    app.get('/api/ips/statistics', (req, res) => {
        try {
            const stats = ipManager.getStatistics();
            res.json(stats);
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    /**
     * GET /api/ips/network-report
     * Retorna relatório completo de rede
     */
    app.get('/api/ips/network-report', (req, res) => {
        try {
            const report = ipManager.getNetworkReport();
            res.json(report);
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    /**
     * GET /api/ips/conflicts
     * Retorna conflitos de IP detectados
     */
    app.get('/api/ips/conflicts', (req, res) => {
        try {
            const conflicts = ipManager.detectIPConflicts();
            res.json({ conflicts, total: conflicts.length });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    /**
     * POST /api/ips/cleanup
     * Executa limpeza de leases expirados
     */
    app.post('/api/ips/cleanup', (req, res) => {
        const auth = req.headers.authorization || '';
        const token = auth.replace('Bearer ', '');
        
        if (!global.validateHealthToken || !global.validateHealthToken(token)) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        try {
            const cleaned = ipManager.cleanupExpiredLeases();
            res.json({
                status: 'cleanup-complete',
                cleanedCount: cleaned
            });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    /**
     * GET /api/ips/history
     * Retorna histórico de alocações de IP
     */
    app.get('/api/ips/history', (req, res) => {
        try {
            const limit = parseInt(req.query.limit || '100');
            const history = ipManager.getHistory(limit);
            res.json({ history, total: history.length });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });

    console.log('[API] Health Check e IP Manager routes registradas');
}

module.exports = {
    setupHealthAndIPRoutes
};
